import { ConfigService } from "@nestjs/config";
import { ArtworkAiService } from "../src/services/artwork-ai.service";

describe("ArtworkAiService recommendation rerank", () => {
  let service: ArtworkAiService;
  let aiClient: { rerankArtworks: jest.Mock };

  beforeEach(() => {
    aiClient = { rerankArtworks: jest.fn() };
    service = new ArtworkAiService({ getOrThrow: jest.fn(() => "postgres://localhost/afrotrace_test") } as unknown as ConfigService, aiClient as never);
  });

  afterEach(async () => {
    await service.onModuleDestroy();
  });

  it("uses deterministic business signals when recommendation vector scores are close", () => {
    const ranked = (service as never as { rankRecommendations(rows: unknown[]): Array<{ recommendedArtworkId: string; score: number }> }).rankRecommendations([
      {
        recommended_artwork_id: "unverified_more_similar",
        text_similarity: "0.90",
        image_similarity: "0.90",
        artwork_status: "listed",
        artwork_visibility: "public",
        artwork_deleted_at: null,
        artwork_created_at: "2024-01-01T00:00:00.000Z",
        artist_verification_status: "pending",
        artwork_verification_status: null,
        verification_score: null,
        title: "Unverified",
        description: "A mask",
        story: null,
        culture: "Yoruba",
        origin_country: "Nigeria",
        origin_region: "Oyo",
        materials: "wood",
        category_names: ["Sculpture"],
        ai_tags: ["mask"],
      },
      {
        recommended_artwork_id: "verified_less_similar",
        text_similarity: "0.85",
        image_similarity: "0.85",
        artwork_status: "listed",
        artwork_visibility: "public",
        artwork_deleted_at: null,
        artwork_created_at: new Date().toISOString(),
        artist_verification_status: "verified",
        artwork_verification_status: "verified",
        verification_score: "1.0000",
        title: "Verified",
        description: "A sculpture",
        story: null,
        culture: "Yoruba",
        origin_country: "Nigeria",
        origin_region: "Oyo",
        materials: "wood",
        category_names: ["Sculpture"],
        ai_tags: ["spirituality"],
      },
    ]);

    expect(ranked.map((item) => item.recommendedArtworkId)).toEqual(["verified_less_similar", "unverified_more_similar"]);
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it("blends model recommendation scores when Python returns confident results", async () => {
    aiClient.rerankArtworks.mockResolvedValue({
      model: "cross_encoder_artwork_rerank_v1",
      version: "1",
      scores: [
        { id: "deterministic_first", model_relevance_score: 0, confidence: 0.9, reason_codes: [] },
        { id: "model_first", model_relevance_score: 1, confidence: 0.9, reason_codes: [] },
      ],
    });
    const row = {
      text_similarity: "0.90",
      image_similarity: "0.90",
      artwork_status: "listed",
      artwork_visibility: "public",
      artwork_deleted_at: null,
      artwork_created_at: new Date().toISOString(),
      artist_verification_status: "verified",
      artwork_verification_status: "verified",
      verification_score: "1.0000",
      title: "Artwork",
      description: "A mask",
      story: null,
      culture: "Yoruba",
      origin_country: "Nigeria",
      origin_region: "Oyo",
      materials: "wood",
      category_names: ["Sculpture"],
      ai_tags: ["mask"],
    };
    const deterministic = (service as never as { rankRecommendations(rows: unknown[]): Array<{ recommendedArtworkId: string; score: number; deterministicScore: number; row: unknown }> }).rankRecommendations([
      { ...row, recommended_artwork_id: "deterministic_first" },
      { ...row, recommended_artwork_id: "model_first", text_similarity: "0.85", image_similarity: "0.85" },
    ]);

    const result = await (service as never as { applyRecommendationModelRerank(source: unknown, rows: unknown[]): Promise<{ recommendations: Array<{ recommendedArtworkId: string }>; usedModel: boolean }> }).applyRecommendationModelRerank(
      { id: "source", title: "Source", deterministic_score: 1 },
      deterministic,
    );

    expect(result.usedModel).toBe(true);
    expect(result.recommendations.map((item) => item.recommendedArtworkId)).toEqual(["model_first", "deterministic_first"]);
  });
});
