import { BadRequestException, ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { ArtworkRepository } from "../../artworks/repositories/artwork.repository";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { CreateOrderDto } from "../dto/create-order.dto";
import { Order } from "../entities/order.entity";
import { OrderStatus } from "../enums/order-status.enum";
import { PaymentStatus } from "../enums/payment-status.enum";
import { OrderEvents } from "../events/order.events";
import { OrderItemRepository } from "../repositories/order-item.repository";
import { OrderRepository } from "../repositories/order.repository";

@Injectable()
export class CreateOrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly orderItemRepository: OrderItemRepository,
    private readonly artworkRepository: ArtworkRepository,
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
      const artworks = [];

      for (const artworkId of dto.artworkIds) {
        const artwork = await this.artworkRepository.findForUpdate(artworkId, manager);
        if (!artwork) throw new BadRequestException({ code: "ORDER_ARTWORK_NOT_FOUND", message: "One or more artworks were not found." });
        if (artwork.status !== "listed") throw new BadRequestException({ code: "ARTWORK_NOT_PURCHASABLE", message: "Only listed artworks can be purchased." });
        if (artwork.artistId === actor.artistProfile?.id) throw new ForbiddenException({ code: "BUYER_CANNOT_BUY_OWN_ARTWORK", message: "Buyers cannot purchase their own artwork." });
        if (await this.orderItemRepository.existsForArtwork(artworkId, manager)) throw new ConflictException({ code: "ARTWORK_ALREADY_RESERVED_OR_SOLD", message: "Artwork has already been reserved or sold." });
        if (artwork.priceCurrency !== dto.currency.toUpperCase()) throw new BadRequestException({ code: "ORDER_CURRENCY_MISMATCH", message: "All artworks in an order must match the requested currency." });
        artworks.push(artwork);
      }

      const subtotalAmount = artworks.reduce((sum, artwork) => sum + artwork.priceAmount, 0);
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
        }),
        manager,
      );

      for (const artwork of artworks) {
        await this.orderItemRepository.save(this.orderItemRepository.create({ orderId: order.id, artworkId: artwork.id, artistId: artwork.artistId, unitPriceAmount: artwork.priceAmount, currency: artwork.priceCurrency }), manager);
        await this.eventDispatcher.queue({ name: OrderEvents.ArtworkReserved, actorId: actor.id, payload: { orderId: order.id, artworkId: artwork.id, buyerId: actor.id } }, manager);
      }

      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.OrderCreated, entityType: "order", entityId: order.id, metadata: { artworkIds: dto.artworkIds } }, manager);
      await this.eventDispatcher.queue({ name: OrderEvents.Created, actorId: actor.id, payload: { orderId: order.id, orderNumber: order.orderNumber, buyerId: actor.id, artworkIds: dto.artworkIds } }, manager);

      if (idempotencyRecord) {
        await this.idempotencyService.complete(idempotencyRecord, order as unknown as Record<string, unknown>, manager);
      }

      return order;
    });
  }
}
