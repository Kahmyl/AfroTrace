import { BadRequestException, Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { createHash } from "node:crypto";
import { Repository } from "typeorm";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { Order } from "../../orders/entities/order.entity";
import { PaymentStatus } from "../../orders/enums/payment-status.enum";
import { Dispute } from "../entities/dispute.entity";
import { Payment } from "../entities/payment.entity";
import { Refund } from "../entities/refund.entity";
import { StripeWebhookEvent } from "../entities/stripe-webhook-event.entity";
import { DisputeStatus, PaymentRecordStatus, RefundStatus, StripeWebhookProcessingStatus } from "../enums/payment.enum";
import { PAYMENT_PROVIDER_CLIENT, PaymentProviderClient } from "../providers/payment-provider.client";
import { PaymentLedgerService } from "./payment-ledger.service";

@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);

  constructor(
    @Inject(PAYMENT_PROVIDER_CLIENT) private readonly providerClient: PaymentProviderClient,
    @InjectRepository(StripeWebhookEvent) private readonly webhookRepository: Repository<StripeWebhookEvent>,
    private readonly transactionManager: TransactionManagerService,
    private readonly paymentLedgerService: PaymentLedgerService,
    private readonly config: ConfigService,
  ) {}

  async handleWebhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !signature) throw new BadRequestException({ code: "STRIPE_WEBHOOK_INVALID", message: "Stripe webhook signature and raw body are required." });
    let event: any;
    try {
      event = this.providerClient.verifyWebhook(rawBody, signature);
    } catch (error) {
      throw new BadRequestException({ code: "STRIPE_WEBHOOK_SIGNATURE_INVALID", message: error instanceof Error ? error.message : "Invalid Stripe webhook signature." });
    }

    const payloadHash = createHash("sha256").update(rawBody).digest("hex");
    const existing = await this.webhookRepository.findOne({ where: { eventId: event.id } });
    if (existing?.status === StripeWebhookProcessingStatus.Processed || existing?.status === StripeWebhookProcessingStatus.Ignored) {
      return { received: true, duplicate: true };
    }

    let settlement: { paymentId: string; orderId: string } | undefined;
    try {
      settlement = await this.transactionManager.runInTransaction(async (manager) => {
        const webhook = existing
          ? manager.getRepository(StripeWebhookEvent).merge(existing, { status: StripeWebhookProcessingStatus.Processing, attempts: existing.attempts + 1 })
          : manager.getRepository(StripeWebhookEvent).create({ eventId: event.id, eventType: event.type, status: StripeWebhookProcessingStatus.Processing, payloadHash, attempts: 1, signatureValid: true });
        await manager.getRepository(StripeWebhookEvent).save(webhook);
        const result = await this.processEvent(manager, event);
        webhook.status = StripeWebhookProcessingStatus.Processed;
        webhook.lastError = null;
        await manager.getRepository(StripeWebhookEvent).save(webhook);
        return result;
      });
    } catch (error) {
      await this.webhookRepository.save(
        this.webhookRepository.create({
          ...(existing ?? {}),
          eventId: event.id,
          eventType: event.type,
          status: StripeWebhookProcessingStatus.Failed,
          payloadHash,
          attempts: (existing?.attempts ?? 0) + 1,
          signatureValid: true,
          lastError: error instanceof Error ? error.message : String(error),
        }),
      );
      throw error;
    }
    if (settlement) await this.paymentLedgerService.queueSettlement({ id: settlement.paymentId, orderId: settlement.orderId } as Payment);

    return { received: true };
  }

  private async processEvent(manager: import("typeorm").EntityManager, event: any): Promise<{ paymentId: string; orderId: string } | undefined> {
    switch (event.type) {
      case "payment_intent.succeeded":
        return this.handlePaymentIntentSucceeded(manager, event.data.object);
      case "payment_intent.payment_failed":
        await this.handlePaymentIntentFailure(manager, event.data.object, PaymentRecordStatus.Failed);
        return undefined;
      case "payment_intent.canceled":
        await this.handlePaymentIntentFailure(manager, event.data.object, PaymentRecordStatus.Canceled);
        return undefined;
      case "charge.refunded":
        await this.handleChargeRefunded(manager, event.data.object);
        return undefined;
      case "charge.dispute.created":
      case "charge.dispute.updated":
      case "charge.dispute.closed":
        await this.handleDispute(manager, event.data.object);
        return undefined;
      case "transfer.created":
      case "transfer.paid":
      case "transfer.failed":
      case "transfer.reversed":
      case "account.updated":
        return undefined;
      default:
        this.logger.debug(`Ignoring Stripe event ${event.type}`);
        return undefined;
    }
  }

  private async handlePaymentIntentSucceeded(manager: import("typeorm").EntityManager, intent: any): Promise<{ paymentId: string; orderId: string } | undefined> {
    const payment = await manager.getRepository(Payment).findOne({ where: { providerPaymentIntentId: intent.id }, lock: { mode: "pessimistic_write" } });
    if (!payment) throw new Error(`Payment not found for Stripe PaymentIntent ${intent.id}.`);
    if (payment.status === PaymentRecordStatus.Succeeded) return;
    const retrieved = await this.providerClient.retrievePaymentIntent(intent.id);
    payment.status = PaymentRecordStatus.Succeeded;
    payment.providerStatus = retrieved.status;
    payment.providerChargeId = retrieved.latestChargeId ?? payment.providerChargeId;
    payment.receiptUrl = retrieved.receiptUrl ?? payment.receiptUrl;
    payment.providerMetadata = { ...payment.providerMetadata, stripeStatus: intent.status };
    payment.paidAt = new Date();
    const saved = await manager.getRepository(Payment).save(payment);
    await this.paymentLedgerService.confirmPayment(manager, saved, { actorId: payment.buyerId, settlementDelayDays: this.config.get<number>("payment.settlementDelayDays", 0) });
    return { paymentId: saved.id, orderId: saved.orderId };
  }

  private async handlePaymentIntentFailure(manager: import("typeorm").EntityManager, intent: any, status: PaymentRecordStatus.Failed | PaymentRecordStatus.Canceled) {
    const payment = await manager.getRepository(Payment).findOne({ where: { providerPaymentIntentId: intent.id }, lock: { mode: "pessimistic_write" } });
    if (!payment) return;
    payment.status = status;
    payment.providerStatus = intent.status;
    payment.failureReason = intent.last_payment_error?.message ?? null;
    await manager.getRepository(Payment).save(payment);
    await manager.getRepository(Order).update(payment.orderId, { paymentStatus: status === PaymentRecordStatus.Canceled ? PaymentStatus.Unpaid : PaymentStatus.Failed });
  }

  private async handleChargeRefunded(manager: import("typeorm").EntityManager, charge: any) {
    const payment = await manager.getRepository(Payment).findOne({ where: { providerChargeId: charge.id } });
    if (!payment) return;
    payment.status = PaymentRecordStatus.Refunded;
    payment.providerStatus = "refunded";
    await manager.getRepository(Payment).save(payment);
    await manager.getRepository(Order).update(payment.orderId, { paymentStatus: PaymentStatus.Refunded });
    for (const refund of charge.refunds.data) {
      await manager.getRepository(Refund).upsert(
        {
          paymentId: payment.id,
          orderId: payment.orderId,
          amount: refund.amount,
          currency: refund.currency.toUpperCase(),
          status: refund.status === "succeeded" ? RefundStatus.Succeeded : RefundStatus.ProviderSubmitted,
          providerRefundId: refund.id,
          reason: refund.reason,
          metadata: { providerStatus: refund.status },
        },
        ["providerRefundId"],
      );
    }
  }

  private async handleDispute(manager: import("typeorm").EntityManager, dispute: any) {
    const payment = dispute.charge ? await manager.getRepository(Payment).findOne({ where: { providerChargeId: String(dispute.charge) } }) : null;
    await manager.getRepository(Dispute).upsert(
      {
        paymentId: payment?.id ?? null,
        orderId: payment?.orderId ?? null,
        providerDisputeId: dispute.id,
        providerChargeId: dispute.charge ? String(dispute.charge) : null,
        amount: dispute.amount,
        currency: dispute.currency.toUpperCase(),
        status: this.mapDisputeStatus(dispute.status),
        providerStatus: dispute.status,
        reason: dispute.reason,
        evidenceDueAt: dispute.evidence_details?.due_by ? new Date(dispute.evidence_details.due_by * 1000) : null,
        metadata: { isChargeRefundable: dispute.is_charge_refundable },
      },
      ["providerDisputeId"],
    );
  }

  private mapDisputeStatus(status: string): DisputeStatus {
    if (status === "needs_response") return DisputeStatus.NeedsResponse;
    if (status === "under_review") return DisputeStatus.UnderReview;
    if (status === "won") return DisputeStatus.Won;
    if (status === "lost") return DisputeStatus.Lost;
    if (status === "warning_closed") return DisputeStatus.WarningClosed;
    return DisputeStatus.Closed;
  }
}
