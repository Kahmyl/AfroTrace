import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { isAllowedOrderStatusTransition } from "../constants/order-status-transitions.constant";
import { isAllowedPaymentStatusTransition } from "../constants/payment-status-transitions.constant";
import { Order } from "../entities/order.entity";
import { OrderStatus } from "../enums/order-status.enum";
import { PaymentStatus } from "../enums/payment-status.enum";
import { OrderEvents } from "../events/order.events";
import { OrderRepository } from "../repositories/order.repository";

@Injectable()
export class ConfirmOrderPaymentService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly idempotencyService: IdempotencyService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, orderId: string, idempotencyKey?: string): Promise<Order> {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can manually confirm payment." });
    }

    const payload = { orderId };
    if (idempotencyKey) {
      const completed = await this.idempotencyService.getCompleted<Order>({ scope: "order.payment.confirm", key: idempotencyKey, actorId: actor.id, payload });
      if (completed) return completed;
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const record = idempotencyKey ? await this.idempotencyService.begin({ scope: "order.payment.confirm", key: idempotencyKey, actorId: actor.id, payload }, manager) : undefined;
      const order = await this.orderRepository.findForUpdate(orderId, manager);
      if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });

      if (order.paymentStatus !== PaymentStatus.Paid) {
        if (!isAllowedPaymentStatusTransition(order.paymentStatus, PaymentStatus.Paid)) throw new ForbiddenException({ code: "PAYMENT_INVALID_STATUS_TRANSITION", message: "Payment cannot be confirmed from the current state." });
        order.paymentStatus = PaymentStatus.Paid;
      }
      if (order.status !== OrderStatus.Confirmed) {
        if (!isAllowedOrderStatusTransition(order.status, OrderStatus.Confirmed)) throw new ForbiddenException({ code: "ORDER_INVALID_STATUS_TRANSITION", message: "Order cannot be confirmed from the current state." });
        order.status = OrderStatus.Confirmed;
      }
      const savedOrder = await this.orderRepository.save(order, manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.PaymentConfirmed, entityType: "order", entityId: order.id }, manager);
      await this.eventDispatcher.queue({ name: OrderEvents.PaymentConfirmed, actorId: actor.id, payload: { orderId: order.id, orderNumber: order.orderNumber, buyerId: order.buyerId } }, manager);
      if (record) await this.idempotencyService.complete(record, savedOrder as unknown as Record<string, unknown>, manager);
      return savedOrder;
    });
  }
}
