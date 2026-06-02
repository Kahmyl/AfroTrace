import { ForbiddenException, Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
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
import { PaymentAttempt } from "../entities/payment-attempt.entity";
import { Payment } from "../entities/payment.entity";
import { PaymentAttemptStatus, PaymentProvider, PaymentRecordStatus } from "../enums/payment.enum";
import { PAYMENT_PROVIDER_CLIENT, PaymentProviderClient } from "../providers/payment-provider.client";

export type PaymentIntentResponse = {
  clientSecret: string | null;
  publishableKey: string | undefined;
  paymentId: string;
  provider: PaymentProvider;
  providerPaymentIntentId: string | null;
  providerStatus: string | null;
};

@Injectable()
export class StripeCheckoutService {
  constructor(
    @Inject(PAYMENT_PROVIDER_CLIENT) private readonly providerClient: PaymentProviderClient,
    @InjectRepository(Payment) private readonly paymentRepository: Repository<Payment>,
    private readonly transactionManager: TransactionManagerService,
    private readonly idempotencyService: IdempotencyService,
    private readonly config: ConfigService,
  ) {}

  async createPaymentIntent(actor: User, orderId: string, idempotencyKey: string): Promise<PaymentIntentResponse> {
    if (this.config.get<string>("payment.provider") !== PaymentProvider.Stripe) {
      throw new ServiceUnavailableException({ code: "STRIPE_CHECKOUT_DISABLED", message: "Stripe checkout is not enabled for this environment." });
    }
    if (actor.role !== UserRole.Buyer) {
      throw new ForbiddenException({ code: "BUYER_ROLE_REQUIRED", message: "Only buyers can initialize checkout." });
    }

    const payload = { orderId, provider: PaymentProvider.Stripe };
    const completed = await this.idempotencyService.getCompleted<PaymentIntentResponse>({ scope: "stripe-payment-intent", key: idempotencyKey, actorId: actor.id, payload });
    if (completed) return completed;

    const result = await this.transactionManager.runInTransaction(async (manager) => {
      const record = await this.idempotencyService.begin({ scope: "stripe-payment-intent", key: idempotencyKey, actorId: actor.id, payload }, manager);
      const order = await manager.getRepository(Order).findOne({ where: { id: orderId }, lock: { mode: "pessimistic_write" } });
      if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });
      if (order.buyerId !== actor.id) throw new ForbiddenException({ code: "ORDER_PAYMENT_FORBIDDEN", message: "Only the buyer can pay for this order." });
      if (order.status !== OrderStatus.Pending) throw new ForbiddenException({ code: "ORDER_NOT_PAYABLE", message: "Only pending orders can be paid." });
      if (order.paymentStatus === PaymentStatus.Paid) throw new ForbiddenException({ code: "ORDER_ALREADY_PAID", message: "Order is already paid." });
      if (![PaymentStatus.Unpaid, PaymentStatus.PaymentPending, PaymentStatus.Failed].includes(order.paymentStatus)) {
        throw new ForbiddenException({ code: "ORDER_PAYMENT_STATE_NOT_PAYABLE", message: "Order cannot be paid from its current payment state." });
      }
      const items = await manager.getRepository(OrderItem).find({ where: { orderId: order.id } });
      if (items.length === 0) throw new ForbiddenException({ code: "ORDER_EMPTY", message: "Order has no items." });

      const existing = await manager.getRepository(Payment).findOne({
        where: { orderId: order.id, provider: PaymentProvider.Stripe, status: PaymentRecordStatus.Created },
        order: { createdAt: "DESC" },
      });
      if (existing?.providerPaymentIntentId && existing.providerStatus !== "canceled") {
        await manager.getRepository(PaymentAttempt).save(
          manager.getRepository(PaymentAttempt).create({
            orderId: order.id,
            paymentId: existing.id,
            buyerId: actor.id,
            provider: PaymentProvider.Stripe,
            status: PaymentAttemptStatus.Reused,
            idempotencyKey,
            providerReference: existing.providerPaymentIntentId,
          }),
        );
        const response: PaymentIntentResponse = {
          clientSecret: (existing.providerMetadata?.clientSecret as string | undefined) ?? null,
          publishableKey: this.config.get<string>("payment.stripePublishableKey"),
          paymentId: existing.id,
          provider: PaymentProvider.Stripe,
          providerPaymentIntentId: existing.providerPaymentIntentId,
          providerStatus: existing.providerStatus,
        };
        await this.idempotencyService.complete(record, response as unknown as Record<string, unknown>, manager);
        return response;
      }

      const intent = await this.providerClient.createPaymentIntent({
        amount: order.totalAmount,
        currency: order.currency,
        idempotencyKey: `payment-intent:${order.id}:${idempotencyKey}`,
        metadata: {
          orderId: order.id,
          orderNumber: order.orderNumber,
          buyerId: actor.id,
          platform: "afrotrace",
        },
      });
      const payment = await manager.getRepository(Payment).save(
        manager.getRepository(Payment).create({
          orderId: order.id,
          buyerId: actor.id,
          provider: PaymentProvider.Stripe,
          status: PaymentRecordStatus.Created,
          amount: order.totalAmount,
          currency: order.currency,
          providerReference: intent.id,
          providerPaymentIntentId: intent.id,
          providerStatus: intent.status,
          providerMetadata: { clientSecret: intent.clientSecret },
        }),
      );
      await manager.getRepository(PaymentAttempt).save(
        manager.getRepository(PaymentAttempt).create({
          orderId: order.id,
          paymentId: payment.id,
          buyerId: actor.id,
          provider: PaymentProvider.Stripe,
          status: PaymentAttemptStatus.Created,
          idempotencyKey,
          providerReference: intent.id,
          metadata: { providerStatus: intent.status },
        }),
      );
      order.paymentStatus = PaymentStatus.PaymentPending;
      await manager.getRepository(Order).save(order);

      const response: PaymentIntentResponse = {
        clientSecret: intent.clientSecret,
        publishableKey: this.config.get<string>("payment.stripePublishableKey"),
        paymentId: payment.id,
        provider: PaymentProvider.Stripe,
        providerPaymentIntentId: intent.id,
        providerStatus: intent.status,
      };
      await this.idempotencyService.complete(record, response as unknown as Record<string, unknown>, manager);
      return response;
    });

    return result;
  }

  listOrderPayments(orderId: string) {
    return this.paymentRepository.find({ where: { orderId }, order: { createdAt: "DESC" } });
  }
}
