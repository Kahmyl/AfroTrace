import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { MarkArtworkSoldService } from "../../artworks/services/mark-artwork-sold.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { isAllowedOrderStatusTransition } from "../constants/order-status-transitions.constant";
import { Order } from "../entities/order.entity";
import { OrderStatus } from "../enums/order-status.enum";
import { PaymentStatus } from "../enums/payment-status.enum";
import { SaleListingStatus, SaleListingType } from "../enums/sale-listing.enum";
import { OrderEvents } from "../events/order.events";
import { OrderItemRepository } from "../repositories/order-item.repository";
import { OrderRepository } from "../repositories/order.repository";
import { SaleListing } from "../entities/sale-listing.entity";

@Injectable()
export class CompleteOrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly orderItemRepository: OrderItemRepository,
    private readonly markArtworkSoldService: MarkArtworkSoldService,
    private readonly transactionManager: TransactionManagerService,
    private readonly idempotencyService: IdempotencyService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, orderId: string, idempotencyKey?: string): Promise<Order> {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can complete orders." });
    }

    const payload = { orderId };
    if (idempotencyKey) {
      const completed = await this.idempotencyService.getCompleted<Order>({ scope: "order.complete", key: idempotencyKey, actorId: actor.id, payload });
      if (completed) return completed;
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const record = idempotencyKey ? await this.idempotencyService.begin({ scope: "order.complete", key: idempotencyKey, actorId: actor.id, payload }, manager) : undefined;
      const order = await this.orderRepository.findForUpdate(orderId, manager);
      if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });
      if (order.paymentStatus !== PaymentStatus.Paid) throw new ForbiddenException({ code: "ORDER_PAYMENT_NOT_PAID", message: "Order payment must be paid before completion." });
      if (order.status !== OrderStatus.Completed) {
        if (!isAllowedOrderStatusTransition(order.status, OrderStatus.Completed)) throw new ForbiddenException({ code: "ORDER_INVALID_STATUS_TRANSITION", message: "Order cannot be completed from the current state." });
        order.status = OrderStatus.Completed;
      }
      const items = await this.orderItemRepository.findByOrder(order.id, manager);
      for (const item of items) {
        if (item.listingType === SaleListingType.Primary) {
          await this.markArtworkSoldService.execute(item.artworkId, order.id, order.buyerId, manager);
        }
        if (item.listingId) {
          await manager.getRepository(SaleListing).update(item.listingId, { status: SaleListingStatus.Sold });
        }
      }
      order.transferStatus = "completed";
      const savedOrder = await this.orderRepository.save(order, manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.OrderCompleted, entityType: "order", entityId: order.id }, manager);
      await this.eventDispatcher.queue({ name: OrderEvents.Completed, actorId: actor.id, payload: { orderId: order.id, orderNumber: order.orderNumber, buyerId: order.buyerId, artworkIds: items.map((item) => item.artworkId), completedAt: new Date() } }, manager);
      if (record) await this.idempotencyService.complete(record, savedOrder as unknown as Record<string, unknown>, manager);
      return savedOrder;
    });
  }
}
