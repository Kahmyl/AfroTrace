import { rankingAlgorithms } from "@afrotrace/shared-utils";
import { SearchArtworksService } from "../src/modules/ai/services/search-artworks.service";

const listedPublicRow = {
  artwork_status: "listed",
  artwork_visibility: "public",
  artwork_deleted_at: null,
  title: "Artwork",
  description: "Description",
  story: null,
  culture: "Yoruba",
  origin_country: "Nigeria",
  origin_region: "Oyo",
  materials: "wood",
  category_names: ["Sculpture"],
  ai_tags: ["spirituality"],
};

describe("SearchArtworksService", () => {
  it("reranks semantic candidates before pagination and logs ranking metadata", async () => {
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([
          {
            artwork_id: "unverified_more_similar",
            similarity: "0.900000",
            distance: "0.100000",
            artwork_created_at: "2024-01-01T00:00:00.000Z",
            artist_verification_status: "pending",
            artwork_verification_status: null,
            verification_score: null,
            ...listedPublicRow,
          },
          {
            artwork_id: "verified_less_similar",
            similarity: "0.850000",
            distance: "0.150000",
            artwork_created_at: new Date().toISOString(),
            artist_verification_status: "verified",
            artwork_verification_status: "verified",
            verification_score: "1.0000",
            ...listedPublicRow,
          },
        ]),
    };
    const aiClient = {
      generateTextEmbedding: jest.fn().mockResolvedValue({ embedding: [0.1, 0.2, 0.3] }),
      rerankArtworks: jest.fn().mockRejectedValue(new Error("model unavailable")),
    };
    const artworkRepository = {
      findByIdWithPresentation: jest.fn(async (id: string) => ({ id, status: "listed", visibility: "public" })),
    };
    const searchQueryRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const service = new SearchArtworksService(dataSource as never, aiClient as never, artworkRepository as never, searchQueryRepository as never);

    const response = await service.semantic({ q: "spiritual Yoruba sculpture", page: 1, limit: 1, sort: "newest" as never });

    expect(response.items.map((item) => item.id)).toEqual(["verified_less_similar"]);
    expect(response.meta.totalItems).toBe(2);
    expect(dataSource.query).toHaveBeenNthCalledWith(2, expect.not.stringContaining("OFFSET"), expect.arrayContaining([100]));
    expect(searchQueryRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        searchType: "semantic",
        filters: expect.objectContaining({
          candidateCount: 2,
          deterministicAlgorithm: rankingAlgorithms.semanticBusinessRerankV1,
          modelRerankAttempted: true,
          modelRerankUsed: false,
          rankingAlgorithm: rankingAlgorithms.semanticBusinessRerankV1,
        }),
        resultCount: 2,
      }),
    );
  });

  it("blends model rerank scores after deterministic rerank and before pagination", async () => {
    const dataSource = {
      query: jest
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([
          {
            artwork_id: "deterministic_first",
            similarity: "0.900000",
            distance: "0.100000",
            artwork_created_at: new Date().toISOString(),
            artist_verification_status: "verified",
            artwork_verification_status: "verified",
            verification_score: "1.0000",
            ...listedPublicRow,
          },
          {
            artwork_id: "model_first",
            similarity: "0.850000",
            distance: "0.150000",
            artwork_created_at: new Date().toISOString(),
            artist_verification_status: "verified",
            artwork_verification_status: "verified",
            verification_score: "1.0000",
            ...listedPublicRow,
          },
        ]),
    };
    const aiClient = {
      generateTextEmbedding: jest.fn().mockResolvedValue({ embedding: [0.1, 0.2, 0.3] }),
      rerankArtworks: jest.fn().mockResolvedValue({
        model: "cross_encoder_artwork_rerank_v1",
        version: "1",
        scores: [
          { id: "deterministic_first", model_relevance_score: 0, confidence: 0.9, reason_codes: [] },
          { id: "model_first", model_relevance_score: 1, confidence: 0.9, reason_codes: [] },
        ],
      }),
    };
    const artworkRepository = {
      findByIdWithPresentation: jest.fn(async (id: string) => ({ id, status: "listed", visibility: "public" })),
    };
    const searchQueryRepository = {
      create: jest.fn((value) => value),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const service = new SearchArtworksService(dataSource as never, aiClient as never, artworkRepository as never, searchQueryRepository as never);

    const response = await service.semantic({ q: "spiritual Yoruba sculpture", page: 1, limit: 1, sort: "newest" as never });

    expect(aiClient.rerankArtworks).toHaveBeenCalledWith(expect.objectContaining({ task: "semantic_search", candidates: expect.arrayContaining([expect.objectContaining({ deterministic_score: expect.any(Number) })]) }));
    expect(response.items.map((item) => item.id)).toEqual(["model_first"]);
    expect(searchQueryRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        filters: expect.objectContaining({
          modelAlgorithm: "cross_encoder_artwork_rerank_v1",
          modelVersion: "1",
          modelRerankUsed: true,
          rankingAlgorithm: rankingAlgorithms.semanticModelBusinessRerankV1,
        }),
      }),
    );
  });
});
