export type HealthResponse = {
  status: "ok";
  service: string;
};

export enum ArtworkStatus {
  Draft = "draft",
  PendingReview = "pending_review",
  Approved = "approved",
  Rejected = "rejected",
  Minted = "minted",
  Listed = "listed",
  Sold = "sold",
}

export enum AIProcessingStatus {
  Pending = "pending",
  Processing = "processing",
  Completed = "completed",
  Failed = "failed",
}

export enum BlockchainTxStatus {
  Pending = "pending",
  Submitted = "submitted",
  Confirmed = "confirmed",
  Failed = "failed",
  Reverted = "reverted",
}

export enum RoyaltyStatus {
  Pending = "pending",
  Calculated = "calculated",
  Paid = "paid",
  Failed = "failed",
}

export enum SaleListingType {
  Primary = "primary",
  Resale = "resale",
}

export enum SaleListingStatus {
  Active = "active",
  Reserved = "reserved",
  Sold = "sold",
  Cancelled = "cancelled",
}

export enum PaymentProvider {
  InternalLedger = "internal_ledger",
}

export enum DomainEventName {
  ArtworkCreated = "artwork.created",
  ArtworkAiProcessingStarted = "artwork.ai_processing_started",
  ArtworkEmbeddingGenerated = "artwork.embedding_generated",
  ArtworkApproved = "artwork.approved",
  ArtworkMinted = "artwork.minted",
  BlockchainTransactionSubmitted = "blockchain.transaction_submitted",
  BlockchainTransactionConfirmed = "blockchain.transaction_confirmed",
  RoyaltyPaid = "royalty.paid",
}

export type DomainEventPayloads = {
  [DomainEventName.ArtworkCreated]: {
    artworkId: string;
    artistId: string;
  };
  [DomainEventName.ArtworkAiProcessingStarted]: {
    artworkId: string;
    jobId: string;
  };
  [DomainEventName.ArtworkEmbeddingGenerated]: {
    artworkId: string;
    embeddingId: string;
    model: string;
  };
  [DomainEventName.ArtworkApproved]: {
    artworkId: string;
    approvedBy: string;
  };
  [DomainEventName.ArtworkMinted]: {
    artworkId: string;
    tokenId: string;
    transactionHash: string;
  };
  [DomainEventName.BlockchainTransactionSubmitted]: {
    transactionId: string;
    transactionHash: string;
    chainId: number;
  };
  [DomainEventName.BlockchainTransactionConfirmed]: {
    transactionId: string;
    transactionHash: string;
    blockNumber: string;
  };
  [DomainEventName.RoyaltyPaid]: {
    royaltyId: string;
    paymentId: string;
    amount: string;
  };
};

export type DomainEvent<TName extends DomainEventName = DomainEventName> = {
  id: string;
  name: TName;
  occurredAt: string;
  correlationId: string;
  requestId?: string;
  actorId?: string;
  payload: DomainEventPayloads[TName];
};

export type ArtworkAsset = {
  cloudinary_public_id: string;
  secure_url: string;
  thumbnail_url: string;
  format: string;
  width: number;
  height: number;
  resource_type: string;
};

export type BlockchainTransactionState = "pending" | "confirmed" | "failed";

export enum AuditAction {
  ArtistVerified = "artist.verified",
  ArtworkApproved = "artwork.approved",
  ArtworkRejected = "artwork.rejected",
  MetadataUpdated = "metadata.updated",
  OwnershipChanged = "ownership.changed",
  RoyaltyCalculated = "royalty.calculated",
  AdminOverrideApplied = "admin.override_applied",
}

export type AuditLogEntry = {
  id: string;
  action: AuditAction;
  actorId: string;
  subjectType: string;
  subjectId: string;
  occurredAt: string;
  requestId?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
};

export type ApiErrorResponse = {
  statusCode: number;
  code: string;
  message: string;
  requestId: string;
};

export type IdempotencyScope =
  | "payment"
  | "webhook"
  | "blockchain_transaction"
  | "artwork_mint"
  | "ai_processing_job"
  | "royalty_payout";

export type IdempotencyRecord = {
  key: string;
  scope: IdempotencyScope;
  requestHash: string;
  status: "processing" | "completed" | "failed";
  responseStatusCode?: number;
  responseBody?: unknown;
  expiresAt: string;
};

export type IntelligenceConfidence = "low" | "medium" | "high";
export type DemandLevel = "low" | "medium" | "high";
export type TrendDirection = "down" | "flat" | "up";
export type AnomalySeverity = "low" | "medium" | "high";
export type AnomalyStatus = "open" | "reviewing" | "dismissed" | "resolved";
export type IntelligenceRunStatus = "queued" | "processing" | "completed" | "failed";

export type PricingComparable = {
  artworkId: string;
  title: string;
  priceAmount: number;
  currency: string;
  soldAt?: string | null;
};

export type PricingSuggestion = {
  id: string;
  artworkId: string;
  suggestedMinAmount: number;
  suggestedMaxAmount: number;
  currency: string;
  confidence: IntelligenceConfidence;
  reasonCodes: string[];
  comparableListings: PricingComparable[];
  comparableSales: PricingComparable[];
  algorithm: string;
  sourceWindowStart: string;
  sourceWindowEnd: string;
  generatedAt: string;
};

export type DemandForecast = {
  id: string;
  categoryId?: string | null;
  categoryName?: string | null;
  demandLevel: DemandLevel;
  trendDirection: TrendDirection;
  searchCount: number;
  listingCount: number;
  soldCount: number;
  score: number;
  algorithm: string;
  sourceWindowStart: string;
  sourceWindowEnd: string;
  generatedAt: string;
};

export type TrendingCategory = DemandForecast & {
  rank: number;
};

export type ArtistPerformanceInsight = {
  id: string;
  artistId: string;
  listedCount: number;
  soldCount: number;
  sellThroughRate: number;
  averageSaleAmount: number;
  resaleCount: number;
  royaltyAmount: number;
  currency: string;
  demandLevel: DemandLevel;
  topCategories: string[];
  algorithm: string;
  sourceWindowStart: string;
  sourceWindowEnd: string;
  generatedAt: string;
};

export type BuyerBehaviorSignal = {
  id: string;
  segmentKey: string;
  categoryId?: string | null;
  categoryName?: string | null;
  searchCount: number;
  orderCount: number;
  conversionRate: number;
  demandLevel: DemandLevel;
  algorithm: string;
  sourceWindowStart: string;
  sourceWindowEnd: string;
  generatedAt: string;
};

export type MarketplaceAnomalySignal = {
  id: string;
  signalType: string;
  subjectType: string;
  subjectId?: string | null;
  severity: AnomalySeverity;
  status: AnomalyStatus;
  score: number;
  reasonCodes: string[];
  evidence: Record<string, unknown>;
  algorithm: string;
  detectedAt: string;
};

export type IntelligenceRun = {
  id: string;
  runType: string;
  status: IntelligenceRunStatus;
  algorithm: string;
  sourceWindowStart: string;
  sourceWindowEnd: string;
  metadata: Record<string, unknown>;
  lastError?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  failedAt?: string | null;
  createdAt: string;
};
