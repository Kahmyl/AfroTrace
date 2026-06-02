export const APP_NAME = "AfroTrace";
export const API_VERSION = "v1";
export const API_GLOBAL_PREFIX = `api/${API_VERSION}`;

export {
  blendModelBusinessRerank,
  clampUnit,
  rankingAlgorithms,
  scoreArtistVerification,
  scoreArtworkVerification,
  scoreAvailability,
  scoreFreshness,
  scoreSemanticBusinessRerankV1,
  scoreStructuredFilterMatch,
  scoreTextImageBusinessRerankV1,
  semanticBusinessRerankV1Weights,
} from "./ranking";
export type { ModelBusinessBlendInput, ModelBusinessBlendResult, RankingAlgorithm, RankingScoreBreakdown, SemanticBusinessRankingInput, TextImageBusinessRankingInput } from "./ranking";

export const requiredEnvironmentVariables = [
  "DATABASE_URL",
  "REDIS_URL",
  "JWT_SECRET",
  "AI_SERVICE_URL",
] as const;

export function formatHealthStatus(service: string) {
  return { status: "ok" as const, service };
}

export const requestHeaders = {
  requestId: "x-request-id",
  correlationId: "x-correlation-id",
  idempotencyKey: "idempotency-key",
} as const;

export const idempotencyPolicy = {
  headerName: requestHeaders.idempotencyKey,
  ttlSeconds: 60 * 60 * 24,
  requiredScopes: [
    "payment",
    "webhook",
    "blockchain_transaction",
    "artwork_mint",
    "ai_processing_job",
    "royalty_payout",
  ],
} as const;

export const storageUploadPolicy = {
  maxImageBytes: 15 * 1024 * 1024,
  allowedFormats: ["jpg", "jpeg", "png", "webp"] as const,
  folderTemplate: "afrotrace/{environment}/artworks/{artistId}",
  transformations: {
    original: { quality: "auto", fetch_format: "auto" },
    thumbnail: { width: 400, height: 400, crop: "fill", quality: "auto", fetch_format: "auto" },
    preview: { width: 1200, height: 1200, crop: "limit", quality: "auto", fetch_format: "auto" },
  },
  deletionPolicy: "soft_delete_db_record_then_destroy_cloudinary_asset",
} as const;

export const securityBaseline = {
  cors: {
    allowedOriginsEnv: "CORS_ORIGINS",
    credentials: true,
  },
  rateLimit: {
    ttlMs: 60_000,
    limit: 100,
  },
  jwt: {
    accessTokenTtl: "15m",
    refreshTokenTtl: "30d",
    refreshTokenStorage: "hashed_rotating_token_family",
  },
  passwordHashing: {
    algorithm: "argon2id",
  },
  uploads: {
    validateMimeType: true,
    validateExtension: true,
    scanBeforePublish: true,
  },
  adminRoutes: {
    requireAuthentication: true,
    requireAdminRole: true,
    auditAllMutations: true,
  },
} as const;

export const deadLetterQueuePolicy = {
  attempts: 5,
  backoff: {
    type: "exponential",
    delayMs: 5_000,
  },
  permanentFailureState: "failed_permanently",
  deadLetterQueueSuffix: "dead-letter",
  manualRetryFlow: "inspect_failure_fix_cause_requeue_with_same_correlation_id",
} as const;
