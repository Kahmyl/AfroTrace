import { BadGatewayException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export type TextEmbeddingResponse = {
  embedding: number[];
  model: string;
  dimension: number;
};

export type ImageEmbeddingResponse = TextEmbeddingResponse;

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

export type ImageHashResponse = {
  sha256_hash: string;
  perceptual_hash: string | null;
  average_hash: string | null;
  difference_hash: string | null;
  width: number | null;
  height: number | null;
  mime_type: string | null;
  file_size_bytes: number | null;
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
    this.baseUrl = config.get<string>("AI_SERVICE_URL", "http://localhost:8000").replace(/\/$/, "");
  }

  async generateTextEmbedding(text: string): Promise<TextEmbeddingResponse> {
    return this.validateEmbedding(await this.post<TextEmbeddingResponse>("/embeddings/text", { text }), 384);
  }

  async generateImageEmbedding(imageUrl: string): Promise<ImageEmbeddingResponse> {
    return this.validateEmbedding(await this.post<ImageEmbeddingResponse>("/embeddings/image", { image_url: imageUrl }), 512);
  }

  async suggestMetadata(input: Record<string, unknown>): Promise<MetadataSuggestionResponse> {
    const response = await this.post<MetadataSuggestionResponse>("/metadata/suggest", input);
    if (
      !response ||
      !Array.isArray(response.tags) ||
      !Array.isArray(response.themes) ||
      !Array.isArray(response.materials) ||
      !Array.isArray(response.culture_hints) ||
      typeof response.confidence_score !== "number" ||
      response.confidence_score < 0 ||
      response.confidence_score > 1 ||
      typeof response.model !== "string"
    ) {
      throw new BadGatewayException({ code: "AI_METADATA_INVALID", message: "AI service returned invalid metadata." });
    }

    return response;
  }

  async generateImageHashes(imageUrl: string): Promise<ImageHashResponse> {
    const response = await this.post<ImageHashResponse>("/images/hashes", { image_url: imageUrl });
    if (
      !response ||
      typeof response.sha256_hash !== "string" ||
      !/^[a-f0-9]{64}$/i.test(response.sha256_hash) ||
      (response.perceptual_hash !== null && typeof response.perceptual_hash !== "string") ||
      (response.average_hash !== null && typeof response.average_hash !== "string") ||
      (response.difference_hash !== null && typeof response.difference_hash !== "string") ||
      (response.width !== null && (typeof response.width !== "number" || response.width <= 0)) ||
      (response.height !== null && (typeof response.height !== "number" || response.height <= 0)) ||
      (response.file_size_bytes !== null && (typeof response.file_size_bytes !== "number" || response.file_size_bytes < 0))
    ) {
      throw new BadGatewayException({ code: "AI_IMAGE_HASH_INVALID", message: "AI service returned invalid image hashes." });
    }

    return response;
  }

  async rerankArtworks(input: RerankArtworksRequest): Promise<RerankArtworksResponse> {
    return this.validateRerankResponse(await this.post<RerankArtworksResponse>("/rerank/artworks", input, 3_000), input.candidates.map((candidate) => candidate.id));
  }

  private async post<T>(path: string, body: Record<string, unknown>, timeoutMs = 30_000): Promise<T> {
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

    const payload = (await response.json().catch(() => null)) as T | null;
    if (!response.ok) {
      throw new BadGatewayException({ code: "AI_SERVICE_ERROR", message: "AI service returned an error.", detail: payload });
    }

    return payload as T;
  }

  private validateEmbedding<T extends TextEmbeddingResponse>(response: T, expectedDimension: number): T {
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
      throw new BadGatewayException({ code: "AI_RERANK_INVALID", message: "AI service returned invalid rerank results." });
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
        throw new BadGatewayException({ code: "AI_RERANK_INVALID", message: "AI service returned invalid rerank score." });
      }
      seen.add(score.id);
    }
    return response;
  }
}
