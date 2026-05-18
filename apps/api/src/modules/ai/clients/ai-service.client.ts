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

  private async post<T>(path: string, body: Record<string, unknown>): Promise<T> {
    let response: Response;

    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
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
}
