import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";
import {
  AccountLinkResult,
  ConnectedAccountResult,
  CreatePaymentIntentInput,
  CreateRefundInput,
  CreateTransferInput,
  PaymentIntentResult,
  PaymentProviderClient,
  RefundResult,
  TransferResult,
} from "./payment-provider.client";

@Injectable()
export class StripePaymentProviderClient implements PaymentProviderClient {
  private readonly stripe: any | null;
  private readonly webhookSecret?: string;

  constructor(config: ConfigService) {
    const secretKey = config.get<string>("payment.stripeSecretKey");
    this.webhookSecret = config.get<string>("payment.stripeWebhookSecret");
    this.stripe = secretKey ? new Stripe(secretKey) : null;
  }

  async createPaymentIntent(input: CreatePaymentIntentInput): Promise<PaymentIntentResult> {
    const stripe = this.requireStripe();
    const intent = await stripe.paymentIntents.create(
      {
        amount: input.amount,
        currency: input.currency.toLowerCase(),
        automatic_payment_methods: { enabled: true },
        metadata: input.metadata,
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return this.toPaymentIntentResult(intent);
  }

  async retrievePaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult> {
    const intent = await this.requireStripe().paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
    return this.toPaymentIntentResult(intent);
  }

  async cancelPaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult> {
    const intent = await this.requireStripe().paymentIntents.cancel(paymentIntentId);
    return this.toPaymentIntentResult(intent);
  }

  async createRefund(input: CreateRefundInput): Promise<RefundResult> {
    const refund = await this.requireStripe().refunds.create(
      {
        payment_intent: input.paymentIntentId ?? undefined,
        charge: input.chargeId ?? undefined,
        amount: input.amount,
        reason: input.reason === "fraudulent" || input.reason === "duplicate" || input.reason === "requested_by_customer" ? input.reason : undefined,
        metadata: input.metadata,
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return { id: refund.id, status: refund.status, amount: refund.amount, currency: refund.currency.toUpperCase(), raw: refund };
  }

  async createTransfer(input: CreateTransferInput): Promise<TransferResult> {
    const transfer = await this.requireStripe().transfers.create(
      {
        amount: input.amount,
        currency: input.currency.toLowerCase(),
        destination: input.destinationAccountId,
        transfer_group: input.transferGroup,
        metadata: input.metadata,
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return { id: transfer.id, amount: transfer.amount, currency: transfer.currency.toUpperCase(), raw: transfer };
  }

  async reverseTransfer(transferId: string, input: { amount?: number; idempotencyKey: string; metadata?: Record<string, string> }): Promise<TransferResult> {
    const reversal = await this.requireStripe().transfers.createReversal(
      transferId,
      {
        amount: input.amount,
        metadata: input.metadata,
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return { id: reversal.id, amount: reversal.amount, currency: reversal.currency.toUpperCase(), raw: reversal };
  }

  async createConnectAccount(input: { email: string; metadata: Record<string, string>; idempotencyKey: string }): Promise<ConnectedAccountResult> {
    const account = await this.requireStripe().accounts.create(
      {
        type: "express",
        email: input.email,
        capabilities: {
          transfers: { requested: true },
        },
        metadata: input.metadata,
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return this.toConnectedAccountResult(account);
  }

  async retrieveConnectAccount(accountId: string): Promise<ConnectedAccountResult> {
    return this.toConnectedAccountResult(await this.requireStripe().accounts.retrieve(accountId));
  }

  async createOnboardingLink(input: { accountId: string; refreshUrl: string; returnUrl: string }): Promise<AccountLinkResult> {
    const link = await this.requireStripe().accountLinks.create({
      account: input.accountId,
      refresh_url: input.refreshUrl,
      return_url: input.returnUrl,
      type: "account_onboarding",
    });
    return { url: link.url, expiresAt: link.expires_at };
  }

  verifyWebhook(rawBody: Buffer, signature: string): any {
    if (!this.webhookSecret) {
      throw new ServiceUnavailableException({ code: "STRIPE_WEBHOOK_SECRET_MISSING", message: "Stripe webhook secret is not configured." });
    }
    return this.requireStripe().webhooks.constructEvent(rawBody, signature, this.webhookSecret);
  }

  private requireStripe() {
    if (!this.stripe) {
      throw new ServiceUnavailableException({ code: "STRIPE_NOT_CONFIGURED", message: "Stripe is not configured." });
    }
    return this.stripe;
  }

  private toPaymentIntentResult(intent: any): PaymentIntentResult {
    const charge = typeof intent.latest_charge === "object" && intent.latest_charge ? intent.latest_charge : null;
    return {
      id: intent.id,
      clientSecret: intent.client_secret,
      status: intent.status,
      amount: intent.amount,
      currency: intent.currency.toUpperCase(),
      latestChargeId: charge?.id ?? (typeof intent.latest_charge === "string" ? intent.latest_charge : null),
      receiptUrl: charge && "receipt_url" in charge ? charge.receipt_url : null,
      raw: intent,
    };
  }

  private toConnectedAccountResult(account: any): ConnectedAccountResult {
    return {
      id: account.id,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
      requirementsDue: account.requirements?.currently_due ?? [],
      raw: account,
    };
  }
}
