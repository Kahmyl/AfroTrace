import { describe, expect, it } from "vitest";
import {
  API_GLOBAL_PREFIX,
  blendModelBusinessRerank,
  deadLetterQueuePolicy,
  formatHealthStatus,
  rankingAlgorithms,
  scoreArtistVerification,
  scoreArtworkVerification,
  scoreAvailability,
  scoreFreshness,
  scoreSemanticBusinessRerankV1,
  scoreStructuredFilterMatch,
  scoreTextImageBusinessRerankV1,
  semanticBusinessRerankV1Weights,
} from "./index";

describe("shared setup constants", () => {
  it("returns a standard health response", () => {
    expect(formatHealthStatus("api")).toEqual({ status: "ok", service: "api" });
  });

  it("defines the v1 API prefix", () => {
    expect(API_GLOBAL_PREFIX).toBe("api/v1");
  });

  it("defines a bounded dead-letter retry policy", () => {
    expect(deadLetterQueuePolicy.attempts).toBeGreaterThan(1);
  });
});

describe("deterministic ranking", () => {
  it("keeps semantic rerank weights normalized", () => {
    const total = Object.values(semanticBusinessRerankV1Weights).reduce((sum, weight) => sum + weight, 0);

    expect(total).toBeCloseTo(1);
  });

  it("scores semantic rerank deterministically and clamps unsafe inputs", () => {
    const score = scoreSemanticBusinessRerankV1({
      semanticSimilarity: 1.2,
      filterMatchScore: "0.5",
      provenanceVerificationScore: null,
      freshnessScore: -1,
      artistVerificationScore: 2,
      availabilityScore: Number.NaN,
    });

    expect(score).toEqual({
      algorithm: rankingAlgorithms.semanticBusinessRerankV1,
      finalScore: 0.675,
      semanticSimilarity: 1,
      filterMatchScore: 0.5,
      provenanceVerificationScore: 0,
      freshnessScore: 0,
      artistVerificationScore: 1,
      availabilityScore: 0,
    });
  });

  it("blends text and image similarity before recommendation business rerank", () => {
    const score = scoreTextImageBusinessRerankV1({
      textSimilarity: 0.8,
      imageSimilarity: 0.4,
      filterMatchScore: 0.5,
      provenanceVerificationScore: 1,
      freshnessScore: 1,
      artistVerificationScore: 1,
      availabilityScore: 1,
    });

    expect(score.algorithm).toBe(rankingAlgorithms.textImageBusinessRerankV1);
    expect(score.semanticSimilarity).toBe(0.6);
    expect(score.finalScore).toBe(0.705);
  });

  it("scores verification, availability, freshness, and filters with stable rules", () => {
    expect(scoreArtworkVerification("verified", "0.2")).toBe(1);
    expect(scoreArtworkVerification("pending", "0.6")).toBe(0.6);
    expect(scoreArtworkVerification("rejected", "1")).toBe(0);
    expect(scoreArtistVerification("verified")).toBe(1);
    expect(scoreArtistVerification("pending")).toBe(0);
    expect(scoreAvailability("listed", "public", null)).toBe(1);
    expect(scoreAvailability("sold", "public", null)).toBe(0);
    expect(scoreStructuredFilterMatch(0, 0)).toBe(0.5);
    expect(scoreStructuredFilterMatch(4, 3)).toBe(0.75);
    expect(scoreFreshness("2026-05-01", new Date("2026-05-31T00:00:00Z"))).toBe(1);
    expect(scoreFreshness("2025-05-30", new Date("2026-05-31T00:00:00Z"))).toBe(0.1);
  });

  it("blends model scores only when confidence clears the threshold", () => {
    expect(
      blendModelBusinessRerank({
        algorithm: rankingAlgorithms.semanticModelBusinessRerankV1,
        deterministicScore: 0.8,
        modelRelevanceScore: 1,
        modelConfidence: 0.9,
        deterministicWeight: 0.7,
        modelWeight: 0.3,
      }),
    ).toMatchObject({ finalScore: 0.86, usedModelScore: true });

    expect(
      blendModelBusinessRerank({
        algorithm: rankingAlgorithms.semanticModelBusinessRerankV1,
        deterministicScore: 0.8,
        modelRelevanceScore: 1,
        modelConfidence: 0.2,
        deterministicWeight: 0.7,
        modelWeight: 0.3,
      }),
    ).toMatchObject({ finalScore: 0.8, usedModelScore: false });
  });
});
