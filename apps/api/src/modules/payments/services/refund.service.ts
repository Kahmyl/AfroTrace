import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { Refund } from "../entities/refund.entity";
import { Payment } from "../entities/payment.entity";
import { PaymentRecordStatus, RefundStatus } from "../enums/payment.enum";
import { PAYMENT_PROVIDER_CLIENT, PaymentProviderClient } from "../providers/payment-provider.client";

@Injectable()
export class RefundService {
  constructor(
    @Inject(PAYMENT_PROVIDER_CLIENT) private readonly providerClient: PaymentProviderClient,
    @InjectRepository(Payment) private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(Refund) private readonly refundRepository: Repository<Refund>,
  ) {}

  async createRefund(actor: User, paymentId: string, input: { amount?: number; reason?: string }) {
    if (actor.role !== UserRole.Admin) throw new ForbiddenException({ code: "ADMIN_REQUIRED", message: "Only admins can create refunds." });
    const payment = await this.paymentRepository.findOne({ where: { id: paymentId } });
    if (!payment) throw new ForbiddenException({ code: "PAYMENT_NOT_FOUND", message: "Payment was not found." });
    if (payment.status !== PaymentRecordStatus.Succeeded && payment.status !== PaymentRecordStatus.Refunded) {
      throw new ForbiddenException({ code: "PAYMENT_NOT_REFUNDABLE", message: "Only successful payments can be refunded." });
    }
    const amount = input.amount ?? payment.amount;
    if (amount <= 0 || amount > payment.amount) {
      throw new ForbiddenException({ code: "REFUND_AMOUNT_INVALID", message: "Refund amount must be positive and cannot exceed the payment amount." });
    }
    const refund = await this.refundRepository.save(
      this.refundRepository.create({
        paymentId: payment.id,
        orderId: payment.orderId,
        requestedBy: actor.id,
        amount,
        currency: payment.currency,
        status: RefundStatus.Requested,
        reason: input.reason ?? null,
      }),
    );
    const providerRefund = await this.providerClient.createRefund({
      paymentIntentId: payment.providerPaymentIntentId,
      chargeId: payment.providerChargeId,
      amount,
      reason: input.reason,
      idempotencyKey: `refund:${refund.id}`,
      metadata: { paymentId: payment.id, orderId: payment.orderId, refundId: refund.id },
    });
    refund.providerRefundId = providerRefund.id;
    refund.status = providerRefund.status === "succeeded" ? RefundStatus.Succeeded : RefundStatus.ProviderSubmitted;
    refund.metadata = { providerStatus: providerRefund.status };
    return this.refundRepository.save(refund);
  }

  listRefunds() {
    return this.refundRepository.find({ order: { createdAt: "DESC" } });
  }
}
