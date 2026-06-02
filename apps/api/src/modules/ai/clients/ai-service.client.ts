import { BadGatewayException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export type EmbeddingResponse = {
  embedding: number[];
  model: string;
  dimension: number;
};

export type MetadataSuggestionResponse = {
  tags: string[];
  themes: string[];
  materials: string[];
  style: string | null;
  culture_hints: string[];
  suggested_description: string | null;
  confidence_score: number;
  model: string;
};

export type RerankArtworkCandidate = {
  id: string;
  title: string;
  description?: string | null;
  story?: string | null;
  culture?: string | null;
  origin_country?: string | null;
  origin_region?: string | null;
  materials?: string | null;
  categories?: string[];
  ai_tags?: string[];
  deterministic_score: number;
};

export type RerankArtworksRequest = {
  task: "semantic_search" | "similar_artworks";
  query?: string | null;
  source_artwork?: RerankArtworkCandidate | null;
  candidates: RerankArtworkCandidate[];
};

export type RerankArtworksResponse = {
  model: string;
  version: string;
  scores: Array<{
    id: string;
    model_relevance_score: number;
    confidence: number;
    reason_codes: string[];
  }>;
};

@Injectable()
export class AiServiceClient {
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.getOrThrow<string>("aiServiceUrl").replace(/\/$/, "");
  }

  async generateTextEmbedding(input: { text: string }): Promise<EmbeddingResponse> {
    const response = await this.post<EmbeddingResponse>("/embeddings/text", input);
    return this.validateEmbedding(response, 384);
  }

  async generateImageEmbedding(input: { imageUrl: string }): Promise<EmbeddingResponse> {
    const response = await this.post<EmbeddingResponse>("/embeddings/image", { image_url: input.imageUrl });
    return this.validateEmbedding(response, 512);
  }

  async rerankArtworks(input: RerankArtworksRequest): Promise<RerankArtworksResponse> {
    const response = await this.post<RerankArtworksResponse>("/rerank/artworks", input, 800);
    return this.validateRerankResponse(response, input.candidates.map((candidate) => candidate.id));
  }

  private async post<T>(path: string, body: Record<string, unknown>, timeoutMs = 15_000): Promise<T> {
    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new BadGatewayException({ code: "AI_SERVICE_UNAVAILABLE", message: error instanceof Error ? error.message : "AI service request failed." });
    }

    const payload = (await response.json().catch(() => null)) as T | { detail?: unknown } | null;

    if (!response.ok) {
      throw new BadGatewayException({ code: "AI_SERVICE_ERROR", message: "AI service returned an error.", detail: payload });
    }

    return payload as T;
  }

  private validateEmbedding(response: EmbeddingResponse, expectedDimension: number): EmbeddingResponse {
    if (
      !response ||
      !Array.isArray(response.embedding) ||
      response.dimension !== expectedDimension ||
      response.embedding.length !== expectedDimension ||
      typeof response.model !== "string" ||
      response.embedding.some((value) => typeof value !== "number" || !Number.isFinite(value))
    ) {
      throw new BadGatewayException({ code: "AI_EMBEDDING_INVALID", message: "AI service returned an invalid embedding response." });
    }

    return response;
  }

  private validateRerankResponse(response: RerankArtworksResponse, expectedIds: string[]): RerankArtworksResponse {
    const expected = new Set(expectedIds);
    const seen = new Set<string>();
    if (!response || typeof response.model !== "string" || typeof response.version !== "string" || !Array.isArray(response.scores) || response.scores.length !== expectedIds.length) {
      throw new BadGatewayException({ code: "AI_RERANK_INVALID", message: "AI service returned an invalid rerank response." });
    }

    for (const score of response.scores) {
      if (
        !score ||
        !expected.has(score.id) ||
        seen.has(score.id) ||
        typeof score.model_relevance_score !== "number" ||
        !Number.isFinite(score.model_relevance_score) ||
        score.model_relevance_score < 0 ||
        score.model_relevance_score > 1 ||
        typeof score.confidence !== "number" ||
        !Number.isFinite(score.confidence) ||
        score.confidence < 0 ||
        score.confidence > 1 ||
        !Array.isArray(score.reason_codes) ||
        score.reason_codes.some((reason) => typeof reason !== "string")
      ) {
        throw new BadGatewayException({ code: "AI_RERANK_INVALID", message: "AI service returned an invalid rerank score." });
      }
      seen.add(score.id);
    }

    return response;
  }
}
