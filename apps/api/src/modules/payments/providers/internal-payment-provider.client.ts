import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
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
export class InternalPaymentProviderClient implements PaymentProviderClient {
  async createPaymentIntent(input: CreatePaymentIntentInput): Promise<PaymentIntentResult> {
    const id = `pi_internal_${randomUUID()}`;
    return { id, clientSecret: `${id}_secret_internal`, status: "requires_payment_method", amount: input.amount, currency: input.currency.toUpperCase(), raw: input };
  }

  async retrievePaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult> {
    return { id: paymentIntentId, clientSecret: `${paymentIntentId}_secret_internal`, status: "succeeded", amount: 0, currency: "USD" };
  }

  async cancelPaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult> {
    return { id: paymentIntentId, clientSecret: null, status: "canceled", amount: 0, currency: "USD" };
  }

  async createRefund(input: CreateRefundInput): Promise<RefundResult> {
    return { id: `re_internal_${randomUUID()}`, status: "succeeded", amount: input.amount, currency: "USD", raw: input };
  }

  async createTransfer(input: CreateTransferInput): Promise<TransferResult> {
    return { id: `tr_internal_${randomUUID()}`, status: "paid", amount: input.amount, currency: input.currency.toUpperCase(), raw: input };
  }

  async reverseTransfer(transferId: string): Promise<TransferResult> {
    return { id: `trr_internal_${transferId}`, status: "reversed", amount: 0, currency: "USD" };
  }

  async createConnectAccount(input: { email: string; metadata: Record<string, string> }): Promise<ConnectedAccountResult> {
    return { id: `acct_internal_${randomUUID()}`, chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: [], raw: input };
  }

  async retrieveConnectAccount(accountId: string): Promise<ConnectedAccountResult> {
    return { id: accountId, chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: [] };
  }

  async createOnboardingLink(): Promise<AccountLinkResult> {
    return { url: "http://localhost:5173/dashboard/payouts", expiresAt: Math.floor(Date.now() / 1000) + 300 };
  }

  verifyWebhook(): any {
    throw new Error("Internal payment provider does not support Stripe webhooks.");
  }
}
