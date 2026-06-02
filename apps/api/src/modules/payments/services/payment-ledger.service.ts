import { Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { randomUUID } from "node:crypto";
import type { EntityManager } from "typeorm";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { OrderItem } from "../../orders/entities/order-item.entity";
import { Order } from "../../orders/entities/order.entity";
import { SaleListing } from "../../orders/entities/sale-listing.entity";
import { OrderStatus } from "../../orders/enums/order-status.enum";
import { PaymentStatus } from "../../orders/enums/payment-status.enum";
import { SaleListingStatus, SaleListingType } from "../../orders/enums/sale-listing.enum";
import { OrderEvents } from "../../orders/events/order.events";
import { RoyaltyEvent } from "../../royalties/entities/royalty-event.entity";
import { RoyaltyEventStatus } from "../../royalties/enums/royalty-event.enum";
import { LedgerEntry } from "../entities/ledger-entry.entity";
import { Payment } from "../entities/payment.entity";
import { Payout } from "../entities/payout.entity";
import { LedgerEntryType, PayoutStatus, PayoutType } from "../enums/payment.enum";

@Injectable()
export class PaymentLedgerService {
  constructor(
    @InjectQueue("payment") private readonly paymentQueue: Queue,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async confirmPayment(manager: EntityManager, payment: Payment, options: { actorId?: string | null; settlementDelayDays: number }): Promise<void> {
    const order = await manager.getRepository(Order).findOne({ where: { id: payment.orderId }, lock: { mode: "pessimistic_write" } });
    if (!order) throw new Error(`Order ${payment.orderId} was not found.`);
    if (order.paymentStatus === PaymentStatus.Paid) return;

    const items = await manager.getRepository(OrderItem).find({ where: { orderId: order.id } });
    if (items.length === 0) throw new Error(`Order ${order.id} has no items.`);

    const groupId = randomUUID();
    const ledgerRows: LedgerEntry[] = [
      manager.getRepository(LedgerEntry).create({
        groupId,
        orderId: order.id,
        paymentId: payment.id,
        type: LedgerEntryType.BuyerCharge,
        accountKey: `buyer:${order.buyerId}`,
        amount: order.totalAmount,
        currency: order.currency,
        metadata: { provider: payment.provider, providerPaymentIntentId: payment.providerPaymentIntentId },
      }),
      manager.getRepository(LedgerEntry).create({
        groupId,
        orderId: order.id,
        paymentId: payment.id,
        type: LedgerEntryType.PlatformFee,
        accountKey: "platform:fees",
        amount: -order.platformFeeAmount,
        currency: order.currency,
        metadata: { provider: payment.provider },
      }),
    ];

    for (const item of items) {
      if (!item.sellerUserId) throw new Error(`Order item ${item.id} is missing seller_user_id.`);
      ledgerRows.push(
        manager.getRepository(LedgerEntry).create({
          groupId,
          orderId: order.id,
          paymentId: payment.id,
          type: LedgerEntryType.SellerPayout,
          accountKey: `seller:${item.sellerUserId}`,
          amount: -item.sellerPayoutAmount,
          currency: order.currency,
          metadata: { orderItemId: item.id, artworkId: item.artworkId },
        }),
      );
      if (item.royaltyAmount > 0) {
        ledgerRows.push(
          manager.getRepository(LedgerEntry).create({
            groupId,
            orderId: order.id,
            paymentId: payment.id,
            type: LedgerEntryType.ArtistRoyalty,
            accountKey: `artist:${item.artistId}`,
            amount: -item.royaltyAmount,
            currency: order.currency,
            metadata: { orderItemId: item.id, artworkId: item.artworkId },
          }),
        );
      }
    }

    const ledgerTotal = ledgerRows.reduce((sum, row) => sum + row.amount, 0);
    if (ledgerTotal !== 0) throw new Error(`Ledger group ${groupId} does not balance: ${ledgerTotal}`);
    await manager.getRepository(LedgerEntry).save(ledgerRows);

    const availableAt = new Date(Date.now() + Math.max(0, options.settlementDelayDays) * 24 * 60 * 60 * 1000);
    for (const item of items) {
      const sellerUserId = item.sellerUserId;
      if (!sellerUserId) throw new Error(`Order item ${item.id} is missing seller_user_id.`);
      await manager.getRepository(Payout).save(
        manager.getRepository(Payout).create({
          orderId: order.id,
          paymentId: payment.id,
          recipientUserId: sellerUserId,
          type: PayoutType.Seller,
          status: PayoutStatus.Pending,
          amount: item.sellerPayoutAmount,
          currency: order.currency,
          availableAt,
        }),
      );

      if (item.listingType === SaleListingType.Resale && item.royaltyAmount > 0) {
        const artist = (await manager.query(`SELECT user_id FROM artist_profiles WHERE id = $1`, [item.artistId])) as Array<{ user_id: string }>;
        if (!artist[0]?.user_id) throw new Error(`Artist profile ${item.artistId} is missing user_id.`);
        const royaltyPayout = await manager.getRepository(Payout).save(
          manager.getRepository(Payout).create({
            orderId: order.id,
            paymentId: payment.id,
            recipientUserId: artist[0].user_id,
            type: PayoutType.ArtistRoyalty,
            status: PayoutStatus.Pending,
            amount: item.royaltyAmount,
            currency: order.currency,
            availableAt,
          }),
        );
        await manager.getRepository(RoyaltyEvent).save(
          manager.getRepository(RoyaltyEvent).create({
            orderId: order.id,
            orderItemId: item.id,
            artworkId: item.artworkId,
            artistId: item.artistId,
            paymentId: payment.id,
            payoutId: royaltyPayout.id,
            royaltyBps: item.royaltyBps,
            saleAmount: item.unitPriceAmount,
            royaltyAmount: item.royaltyAmount,
            currency: order.currency,
            status: RoyaltyEventStatus.Calculated,
          }),
        );
      }

      if (item.listingId) {
        await manager.getRepository(SaleListing).update(item.listingId, { status: SaleListingStatus.Sold });
      }
    }

    order.paymentStatus = PaymentStatus.Paid;
    order.status = OrderStatus.Confirmed;
    order.settlementStatus = "pending_settlement";
    order.transferStatus = "pending";
    await manager.getRepository(Order).save(order);

    await this.auditLogService.write({ actorId: options.actorId ?? order.buyerId, action: AuditAction.PaymentConfirmed, entityType: "order", entityId: order.id, metadata: { paymentId: payment.id, provider: payment.provider } }, manager);
    await this.eventDispatcher.queue({ name: OrderEvents.PaymentConfirmed, actorId: options.actorId ?? order.buyerId, payload: { orderId: order.id, orderNumber: order.orderNumber, buyerId: order.buyerId, paymentId: payment.id } }, manager);
  }

  async queueSettlement(payment: Payment) {
    await this.paymentQueue.add("settle-payouts", { paymentId: payment.id, orderId: payment.orderId }, { jobId: `settle-payouts-${payment.id}` });
  }
}
