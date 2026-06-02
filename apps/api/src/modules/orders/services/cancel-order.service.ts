import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { isAllowedOrderStatusTransition } from "../constants/order-status-transitions.constant";
import { Order } from "../entities/order.entity";
import { OrderItem } from "../entities/order-item.entity";
import { SaleListing } from "../entities/sale-listing.entity";
import { OrderStatus } from "../enums/order-status.enum";
import { PaymentStatus } from "../enums/payment-status.enum";
import { SaleListingStatus } from "../enums/sale-listing.enum";
import { OrderEvents } from "../events/order.events";
import { OrderRepository } from "../repositories/order.repository";

@Injectable()
export class CancelOrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, orderId: string): Promise<Order> {
    if (actor.role !== UserRole.Admin && actor.role !== UserRole.Buyer) {
      throw new ForbiddenException({ code: "ORDER_CANCEL_FORBIDDEN", message: "Only buyers or admins can cancel orders." });
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const order = await this.orderRepository.findForUpdate(orderId, manager);
      if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });
      if (actor.role === UserRole.Buyer && order.buyerId !== actor.id) throw new ForbiddenException({ code: "ORDER_OWNER_REQUIRED", message: "Buyers can only cancel their own orders." });
      if (actor.status === UserStatus.Suspended) throw new ForbiddenException({ code: "USER_SUSPENDED", message: "Suspended users cannot cancel orders." });
      if (!isAllowedOrderStatusTransition(order.status, OrderStatus.Cancelled)) throw new ForbiddenException({ code: "ORDER_INVALID_STATUS_TRANSITION", message: "Order cannot be cancelled from the current state." });

      order.status = OrderStatus.Cancelled;
      if (order.paymentStatus !== PaymentStatus.Paid) {
        order.paymentStatus = PaymentStatus.Failed;
      }
      const items = await manager.getRepository(OrderItem).find({ where: { orderId: order.id } });
      for (const item of items) {
        if (item.listingId) await manager.getRepository(SaleListing).update(item.listingId, { status: SaleListingStatus.Active });
      }
      const savedOrder = await this.orderRepository.save(order, manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.OrderCancelled, entityType: "order", entityId: order.id }, manager);
      await this.eventDispatcher.queue({ name: OrderEvents.Cancelled, actorId: actor.id, payload: { orderId: order.id, orderNumber: order.orderNumber, buyerId: order.buyerId } }, manager);
      return savedOrder;
    });
  }
}
