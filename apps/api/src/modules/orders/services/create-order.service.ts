import { BadRequestException, ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { CreateOrderDto } from "../dto/create-order.dto";
import { Order } from "../entities/order.entity";
import { SaleListing } from "../entities/sale-listing.entity";
import { OrderStatus } from "../enums/order-status.enum";
import { PaymentStatus } from "../enums/payment-status.enum";
import { SaleListingStatus, SaleListingType } from "../enums/sale-listing.enum";
import { OrderEvents } from "../events/order.events";
import { OrderItemRepository } from "../repositories/order-item.repository";
import { OrderRepository } from "../repositories/order.repository";

@Injectable()
export class CreateOrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly orderItemRepository: OrderItemRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly idempotencyService: IdempotencyService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, dto: CreateOrderDto, idempotencyKey?: string): Promise<Order> {
    if (actor.role !== UserRole.Buyer || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "BUYER_ROLE_REQUIRED", message: "Only active buyers can create orders." });
    }

    if (idempotencyKey) {
      const completed = await this.idempotencyService.getCompleted<Order>({ scope: "order.create", key: idempotencyKey, actorId: actor.id, payload: dto });
      if (completed) return completed;
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const idempotencyRecord = idempotencyKey
        ? await this.idempotencyService.begin({ scope: "order.create", key: idempotencyKey, actorId: actor.id, payload: dto }, manager)
        : undefined;
      const listingIds = dto.listingIds?.length ? dto.listingIds : [];
      const artworkIds = dto.artworkIds?.length ? dto.artworkIds : [];
      const listings: SaleListing[] = [];

      for (const listingId of listingIds) {
        const listing = await manager
          .getRepository(SaleListing)
          .createQueryBuilder("listing")
          .innerJoinAndSelect("listing.artwork", "artwork")
          .innerJoinAndSelect("artwork.artist", "artist")
          .where("listing.id = :listingId", { listingId })
          .setLock("pessimistic_write")
          .getOne();
        if (!listing) throw new BadRequestException({ code: "SALE_LISTING_NOT_FOUND", message: "One or more sale listings were not found." });
        listings.push(listing);
      }

      for (const artworkId of artworkIds) {
        const activeListing = await manager
          .getRepository(SaleListing)
          .createQueryBuilder("listing")
          .innerJoinAndSelect("listing.artwork", "artwork")
          .innerJoinAndSelect("artwork.artist", "artist")
          .where("listing.artwork_id = :artworkId", { artworkId })
          .andWhere("listing.status = :status", { status: SaleListingStatus.Active })
          .setLock("pessimistic_write")
          .getOne();
        if (activeListing) {
          listings.push(activeListing);
          continue;
        }

        const artwork = await manager
          .getRepository(Artwork)
          .createQueryBuilder("artwork")
          .leftJoinAndSelect("artwork.artist", "artist")
          .where("artwork.id = :artworkId", { artworkId })
          .setLock("pessimistic_write")
          .getOne();
        if (!artwork) throw new BadRequestException({ code: "ORDER_ARTWORK_NOT_FOUND", message: "One or more artworks were not found." });
        if (artwork.status !== "listed") throw new BadRequestException({ code: "ARTWORK_NOT_PURCHASABLE", message: "Only listed artworks can be purchased." });
        const listing = await manager.getRepository(SaleListing).save(
          manager.getRepository(SaleListing).create({
            artworkId: artwork.id,
            artwork,
            sellerUserId: artwork.artist.userId,
            type: SaleListingType.Primary,
            status: SaleListingStatus.Active,
            priceAmount: artwork.priceAmount,
            priceCurrency: artwork.priceCurrency,
            sellerWalletAddress: null,
            royaltyBps: 0,
          }),
        );
        listings.push(listing);
      }

      if (listings.length === 0) {
        throw new BadRequestException({ code: "ORDER_EMPTY", message: "Order must contain at least one listing or artwork." });
      }

      for (const listing of listings) {
        if (listing.status !== SaleListingStatus.Active) throw new ConflictException({ code: "SALE_LISTING_NOT_ACTIVE", message: "Sale listing is not active." });
        if (listing.sellerUserId === actor.id) throw new ForbiddenException({ code: "BUYER_CANNOT_BUY_OWN_LISTING", message: "Buyers cannot purchase their own listing." });
        if (listing.priceCurrency !== dto.currency.toUpperCase()) throw new BadRequestException({ code: "ORDER_CURRENCY_MISMATCH", message: "All listings in an order must match the requested currency." });
      }

      const subtotalAmount = listings.reduce((sum, listing) => sum + listing.priceAmount, 0);
      const platformFeeAmount = Math.round(subtotalAmount * 0.1);
      const order = await this.orderRepository.save(
        this.orderRepository.create({
          buyerId: actor.id,
          orderNumber: `AT-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
          status: OrderStatus.Pending,
          subtotalAmount,
          platformFeeAmount,
          totalAmount: subtotalAmount + platformFeeAmount,
          currency: dto.currency.toUpperCase(),
          paymentStatus: PaymentStatus.Unpaid,
          settlementStatus: "pending",
          transferStatus: "not_required",
        }),
        manager,
      );

      for (const listing of listings) {
        const itemPlatformFee = Math.round(listing.priceAmount * 0.1);
        const royaltyAmount = listing.type === SaleListingType.Resale ? Math.round((listing.priceAmount * listing.royaltyBps) / 10000) : 0;
        await this.orderItemRepository.save(
          this.orderItemRepository.create({
            orderId: order.id,
            artworkId: listing.artworkId,
            listingId: listing.id,
            artistId: listing.artwork.artistId,
            sellerUserId: listing.sellerUserId,
            listingType: listing.type,
            unitPriceAmount: listing.priceAmount,
            platformFeeAmount: itemPlatformFee,
            royaltyBps: listing.royaltyBps,
            royaltyAmount,
            sellerPayoutAmount: listing.priceAmount - royaltyAmount,
            currency: listing.priceCurrency,
          }),
          manager,
        );
        listing.status = SaleListingStatus.Reserved;
        await manager.getRepository(SaleListing).save(listing);
        await this.eventDispatcher.queue({ name: OrderEvents.ArtworkReserved, actorId: actor.id, payload: { orderId: order.id, artworkId: listing.artworkId, listingId: listing.id, buyerId: actor.id } }, manager);
      }

      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.OrderCreated, entityType: "order", entityId: order.id, metadata: { artworkIds: listings.map((listing) => listing.artworkId), listingIds: listings.map((listing) => listing.id) } }, manager);
      await this.eventDispatcher.queue({ name: OrderEvents.Created, actorId: actor.id, payload: { orderId: order.id, orderNumber: order.orderNumber, buyerId: actor.id, artworkIds: listings.map((listing) => listing.artworkId), listingIds: listings.map((listing) => listing.id) } }, manager);

      if (idempotencyRecord) {
        await this.idempotencyService.complete(idempotencyRecord, order as unknown as Record<string, unknown>, manager);
      }

      return order;
    });
  }
}
