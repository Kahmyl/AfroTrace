import type { IdempotencyScope } from "@afrotrace/shared-types";
import { idempotencyPolicy } from "@afrotrace/shared-utils";

export const idempotentOperationScopes: IdempotencyScope[] = [
  "payment",
  "webhook",
  "blockchain_transaction",
  "artwork_mint",
  "ai_processing_job",
  "royalty_payout",
];

export const apiIdempotencyPolicy = {
  ...idempotencyPolicy,
  keyStorage: "database_unique_scope_and_key",
  requestHash: "method_path_actor_body_hash",
  duplicateInFlightResponse: 409,
  replayCompletedResponse: true,
} as const;
