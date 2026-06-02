export const PAYMENT_PROVIDER_CLIENT = Symbol("PAYMENT_PROVIDER_CLIENT");

export type CreatePaymentIntentInput = {
  amount: number;
  currency: string;
  idempotencyKey: string;
  metadata: Record<string, string>;
};

export type PaymentIntentResult = {
  id: string;
  clientSecret: string | null;
  status: string;
  amount: number;
  currency: string;
  latestChargeId?: string | null;
  receiptUrl?: string | null;
  raw?: unknown;
};

export type CreateRefundInput = {
  paymentIntentId?: string | null;
  chargeId?: string | null;
  amount: number;
  reason?: string;
  idempotencyKey: string;
  metadata?: Record<string, string>;
};

export type RefundResult = {
  id: string;
  status: string | null;
  amount: number;
  currency: string;
  raw?: unknown;
};

export type CreateTransferInput = {
  amount: number;
  currency: string;
  destinationAccountId: string;
  idempotencyKey: string;
  transferGroup: string;
  metadata: Record<string, string>;
};

export type TransferResult = {
  id: string;
  status?: string | null;
  amount: number;
  currency: string;
  raw?: unknown;
};

export type ConnectedAccountResult = {
  id: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue: string[];
  raw?: unknown;
};

export type AccountLinkResult = {
  url: string;
  expiresAt: number;
};

export interface PaymentProviderClient {
  createPaymentIntent(input: CreatePaymentIntentInput): Promise<PaymentIntentResult>;
  retrievePaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult>;
  cancelPaymentIntent(paymentIntentId: string): Promise<PaymentIntentResult>;
  createRefund(input: CreateRefundInput): Promise<RefundResult>;
  createTransfer(input: CreateTransferInput): Promise<TransferResult>;
  reverseTransfer(transferId: string, input: { amount?: number; idempotencyKey: string; metadata?: Record<string, string> }): Promise<TransferResult>;
  createConnectAccount(input: { email: string; metadata: Record<string, string>; idempotencyKey: string }): Promise<ConnectedAccountResult>;
  retrieveConnectAccount(accountId: string): Promise<ConnectedAccountResult>;
  createOnboardingLink(input: { accountId: string; refreshUrl: string; returnUrl: string }): Promise<AccountLinkResult>;
  verifyWebhook(rawBody: Buffer, signature: string): any;
}
