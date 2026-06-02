export const rankingAlgorithms = {
  semanticBusinessRerankV1: "semantic_business_rerank_v1",
  semanticModelBusinessRerankV1: "semantic_model_business_rerank_v1",
  textImageBusinessRerankV1: "text_image_business_rerank_v1",
  textImageModelBusinessRerankV1: "text_image_model_business_rerank_v1",
  textImageSimilarityV1: "text_image_similarity_v1",
} as const;

export type RankingAlgorithm = (typeof rankingAlgorithms)[keyof typeof rankingAlgorithms];

export const semanticBusinessRerankV1Weights = {
  semanticSimilarity: 0.55,
  filterMatchScore: 0.15,
  provenanceVerificationScore: 0.1,
  freshnessScore: 0.05,
  artistVerificationScore: 0.05,
  availabilityScore: 0.1,
} as const;

export type SemanticBusinessRankingInput = {
  semanticSimilarity: number | string | null | undefined;
  filterMatchScore?: number | string | null;
  provenanceVerificationScore?: number | string | null;
  freshnessScore?: number | string | null;
  artistVerificationScore?: number | string | null;
  availabilityScore?: number | string | null;
};

export type TextImageBusinessRankingInput = Omit<SemanticBusinessRankingInput, "semanticSimilarity"> & {
  textSimilarity?: number | string | null;
  imageSimilarity?: number | string | null;
};

export type RankingScoreBreakdown = {
  algorithm: RankingAlgorithm;
  finalScore: number;
  semanticSimilarity: number;
  filterMatchScore: number;
  provenanceVerificationScore: number;
  freshnessScore: number;
  artistVerificationScore: number;
  availabilityScore: number;
};

export type ModelBusinessBlendInput = {
  deterministicScore: number | string | null | undefined;
  modelRelevanceScore?: number | string | null;
  modelConfidence?: number | string | null;
  fallbackThreshold?: number;
  deterministicWeight: number;
  modelWeight: number;
  algorithm: RankingAlgorithm;
};

export type ModelBusinessBlendResult = {
  algorithm: RankingAlgorithm;
  finalScore: number;
  deterministicScore: number;
  modelRelevanceScore: number | null;
  modelConfidence: number | null;
  usedModelScore: boolean;
};

export function scoreSemanticBusinessRerankV1(input: SemanticBusinessRankingInput): RankingScoreBreakdown {
  const semanticSimilarity = clampUnit(input.semanticSimilarity);
  const filterMatchScore = clampUnit(input.filterMatchScore ?? 0.5);
  const provenanceVerificationScore = clampUnit(input.provenanceVerificationScore);
  const freshnessScore = clampUnit(input.freshnessScore);
  const artistVerificationScore = clampUnit(input.artistVerificationScore);
  const availabilityScore = clampUnit(input.availabilityScore);

  return {
    algorithm: rankingAlgorithms.semanticBusinessRerankV1,
    finalScore: roundScore(
      semanticSimilarity * semanticBusinessRerankV1Weights.semanticSimilarity +
        filterMatchScore * semanticBusinessRerankV1Weights.filterMatchScore +
        provenanceVerificationScore * semanticBusinessRerankV1Weights.provenanceVerificationScore +
        freshnessScore * semanticBusinessRerankV1Weights.freshnessScore +
        artistVerificationScore * semanticBusinessRerankV1Weights.artistVerificationScore +
        availabilityScore * semanticBusinessRerankV1Weights.availabilityScore,
    ),
    semanticSimilarity,
    filterMatchScore,
    provenanceVerificationScore,
    freshnessScore,
    artistVerificationScore,
    availabilityScore,
  };
}

export function scoreTextImageBusinessRerankV1(input: TextImageBusinessRankingInput): RankingScoreBreakdown {
  const semanticSimilarity = roundScore(clampUnit(input.textSimilarity) * 0.5 + clampUnit(input.imageSimilarity) * 0.5);
  const scored = scoreSemanticBusinessRerankV1({ ...input, semanticSimilarity });

  return {
    ...scored,
    algorithm: rankingAlgorithms.textImageBusinessRerankV1,
    semanticSimilarity,
  };
}

export function blendModelBusinessRerank(input: ModelBusinessBlendInput): ModelBusinessBlendResult {
  const deterministicScore = clampUnit(input.deterministicScore);
  const modelRelevanceScore = input.modelRelevanceScore === undefined || input.modelRelevanceScore === null ? null : clampUnit(input.modelRelevanceScore);
  const modelConfidence = input.modelConfidence === undefined || input.modelConfidence === null ? null : clampUnit(input.modelConfidence);
  const fallbackThreshold = input.fallbackThreshold ?? 0.5;
  const usedModelScore = modelRelevanceScore !== null && modelConfidence !== null && modelConfidence >= fallbackThreshold;
  const finalScore = usedModelScore ? roundScore(deterministicScore * input.deterministicWeight + modelRelevanceScore * input.modelWeight) : deterministicScore;

  return {
    algorithm: input.algorithm,
    finalScore,
    deterministicScore,
    modelRelevanceScore,
    modelConfidence,
    usedModelScore,
  };
}

export function scoreFreshness(createdAt: Date | string | number | null | undefined, now: Date = new Date()): number {
  if (!createdAt) return 0.1;
  const created = createdAt instanceof Date ? createdAt : new Date(createdAt);
  if (Number.isNaN(created.getTime())) return 0.1;

  const ageDays = Math.max(0, (now.getTime() - created.getTime()) / 86_400_000);
  if (ageDays <= 30) return 1;
  if (ageDays <= 90) return 0.75;
  if (ageDays <= 180) return 0.5;
  if (ageDays <= 365) return 0.25;
  return 0.1;
}

export function scoreArtworkVerification(status: string | null | undefined, verificationScore: number | string | null | undefined): number {
  if (status === "verified") return 1;
  if (status === "rejected" || status === "flagged") return 0;
  return clampUnit(verificationScore);
}

export function scoreArtistVerification(status: string | null | undefined): number {
  return status === "verified" ? 1 : 0;
}

export function scoreAvailability(status: string | null | undefined, visibility: string | null | undefined, deletedAt?: Date | string | null): number {
  return status === "listed" && visibility === "public" && !deletedAt ? 1 : 0;
}

export function scoreStructuredFilterMatch(providedFilterCount: number, matchedFilterCount: number): number {
  if (providedFilterCount <= 0) return 0.5;
  return clampUnit(matchedFilterCount / providedFilterCount);
}

export function clampUnit(value: number | string | null | undefined): number {
  const numeric = typeof value === "string" ? Number(value) : value;
  if (typeof numeric !== "number" || !Number.isFinite(numeric)) return 0;
  if (numeric <= 0) return 0;
  if (numeric >= 1) return 1;
  return numeric;
}

function roundScore(value: number): number {
  return Number(value.toFixed(6));
}
