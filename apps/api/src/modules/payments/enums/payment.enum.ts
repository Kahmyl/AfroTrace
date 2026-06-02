export enum PaymentProvider {
  InternalLedger = "internal_ledger",
  Stripe = "stripe",
}

export enum PaymentRecordStatus {
  Created = "created",
  RequiresAction = "requires_action",
  Processing = "processing",
  Succeeded = "succeeded",
  Failed = "failed",
  Canceled = "canceled",
  Refunded = "refunded",
}

export enum LedgerEntryType {
  BuyerCharge = "buyer_charge",
  SaleRevenue = "sale_revenue",
  PlatformFee = "platform_fee",
  SellerPayout = "seller_payout",
  ArtistRoyalty = "artist_royalty",
  Refund = "refund",
  TransferReversal = "transfer_reversal",
  DisputeAdjustment = "dispute_adjustment",
}

export enum PayoutType {
  Seller = "seller",
  ArtistRoyalty = "artist_royalty",
}

export enum PayoutStatus {
  Pending = "pending",
  TransferPending = "transfer_pending",
  Paid = "paid",
  Failed = "failed",
  Canceled = "canceled",
}

export enum PaymentAttemptStatus {
  Created = "created",
  Reused = "reused",
  Failed = "failed",
}

export enum StripeWebhookProcessingStatus {
  Received = "received",
  Processing = "processing",
  Processed = "processed",
  Failed = "failed",
  Ignored = "ignored",
}

export enum RefundStatus {
  Requested = "requested",
  ProviderSubmitted = "provider_submitted",
  Succeeded = "succeeded",
  Failed = "failed",
  Canceled = "canceled",
}

export enum DisputeStatus {
  NeedsResponse = "needs_response",
  UnderReview = "under_review",
  Won = "won",
  Lost = "lost",
  WarningClosed = "warning_closed",
  Closed = "closed",
}

export enum PayoutAccountStatus {
  Created = "created",
  OnboardingRequired = "onboarding_required",
  Pending = "pending",
  Enabled = "enabled",
  Restricted = "restricted",
  Rejected = "rejected",
}

export enum PayoutTransferStatus {
  Pending = "pending",
  Submitted = "submitted",
  Paid = "paid",
  Failed = "failed",
  Reversed = "reversed",
}

export enum PaymentReconciliationStatus {
  Open = "open",
  AutoRepaired = "auto_repaired",
  NeedsReview = "needs_review",
  Resolved = "resolved",
}
