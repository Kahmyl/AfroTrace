import { ForbiddenException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { IdempotencyService } from "../../../common/idempotency/idempotency.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { OrderItem } from "../../orders/entities/order-item.entity";
import { Order } from "../../orders/entities/order.entity";
import { OrderStatus } from "../../orders/enums/order-status.enum";
import { PaymentStatus } from "../../orders/enums/payment-status.enum";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { Payment } from "../entities/payment.entity";
import { PaymentProvider, PaymentRecordStatus } from "../enums/payment.enum";
import { PaymentLedgerService } from "./payment-ledger.service";

@Injectable()
export class InternalPaymentService {
  constructor(
    @InjectRepository(Payment) private readonly paymentRepository: Repository<Payment>,
    private readonly transactionManager: TransactionManagerService,
    private readonly idempotencyService: IdempotencyService,
    private readonly paymentLedgerService: PaymentLedgerService,
  ) {}

  async payOrder(actor: User, orderId: string, idempotencyKey?: string): Promise<Payment> {
    if (actor.role !== UserRole.Buyer) {
      throw new ForbiddenException({ code: "BUYER_ROLE_REQUIRED", message: "Only buyers can pay for orders." });
    }

    const payload = { orderId };
    if (idempotencyKey) {
      const completed = await this.idempotencyService.getCompleted<Payment>({ scope: "payment", key: idempotencyKey, actorId: actor.id, payload });
      if (completed) return completed;
    }

    const payment = await this.transactionManager.runInTransaction(async (manager) => {
      const record = idempotencyKey ? await this.idempotencyService.begin({ scope: "payment", key: idempotencyKey, actorId: actor.id, payload }, manager) : undefined;
      const order = await manager.getRepository(Order).findOne({ where: { id: orderId }, lock: { mode: "pessimistic_write" } });
      if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });
      if (order.buyerId !== actor.id) throw new ForbiddenException({ code: "ORDER_PAYMENT_FORBIDDEN", message: "Only the buyer can pay for this order." });
      if (order.paymentStatus === PaymentStatus.Paid) {
        const existing = await manager.getRepository(Payment).findOne({ where: { orderId: order.id, status: PaymentRecordStatus.Succeeded }, order: { createdAt: "DESC" } });
        if (existing) return existing;
      }
      if (order.status !== OrderStatus.Pending) throw new ForbiddenException({ code: "ORDER_NOT_PAYABLE", message: "Only pending orders can be paid." });

      const items = await manager.getRepository(OrderItem).find({ where: { orderId: order.id } });
      if (items.length === 0) throw new ForbiddenException({ code: "ORDER_EMPTY", message: "Order has no items." });

      const savedPayment = await manager.getRepository(Payment).save(
        manager.getRepository(Payment).create({
          orderId: order.id,
          buyerId: actor.id,
          provider: PaymentProvider.InternalLedger,
          status: PaymentRecordStatus.Succeeded,
          amount: order.totalAmount,
          currency: order.currency,
          providerReference: `internal-${order.id}-${Date.now()}`,
          providerStatus: "succeeded",
          providerMetadata: {},
          paidAt: new Date(),
        }),
      );

      await this.paymentLedgerService.confirmPayment(manager, savedPayment, { actorId: actor.id, settlementDelayDays: 0 });
      if (record) await this.idempotencyService.complete(record, savedPayment as unknown as Record<string, unknown>, manager);
      return savedPayment;
    });

    await this.paymentLedgerService.queueSettlement(payment);
    return payment;
  }

  listOrderPayments(orderId: string) {
    return this.paymentRepository.find({ where: { orderId }, order: { createdAt: "DESC" } });
  }
}
