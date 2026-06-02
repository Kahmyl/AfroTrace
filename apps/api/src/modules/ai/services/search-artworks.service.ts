import { Injectable } from "@nestjs/common";
import {
  blendModelBusinessRerank,
  rankingAlgorithms,
  scoreArtistVerification,
  scoreArtworkVerification,
  scoreAvailability,
  scoreFreshness,
  scoreSemanticBusinessRerankV1,
  scoreStructuredFilterMatch,
} from "@afrotrace/shared-utils";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import type { PaginatedResponse } from "../../../common/http/pagination.interface";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { ArtworkStatus } from "../../artworks/enums/artwork-status.enum";
import { ArtworkVisibility } from "../../artworks/enums/artwork-visibility.enum";
import { ArtworkRepository } from "../../artworks/repositories/artwork.repository";
import { SearchArtworksQueryDto } from "../dto/search-artworks-query.dto";
import { VisualSearchDto } from "../dto/visual-search.dto";
import { SearchQuery } from "../entities/search-query.entity";
import { AiServiceClient, RerankArtworkCandidate, RerankArtworksResponse } from "../clients/ai-service.client";

type SimilarityRow = {
  artwork_id: string;
  similarity: string;
  distance: string;
  artwork_status: string;
  artwork_visibility: string;
  artwork_deleted_at: Date | string | null;
  artwork_created_at: Date | string;
  artist_verification_status: string | null;
  artwork_verification_status: string | null;
  verification_score: string | null;
  category_names: string[];
  ai_tags: string[];
  title: string;
  description: string | null;
  story: string | null;
  culture: string | null;
  origin_country: string | null;
  origin_region: string | null;
  materials: string | null;
};

type ScoredSimilarityRow = SimilarityRow & {
  rankingScore?: number;
  deterministicScore?: number;
  modelRelevanceScore?: number | null;
  modelConfidence?: number | null;
};

type ModelRerankStatus = {
  attempted: boolean;
  used: boolean;
  model: string | null;
  version: string | null;
  error: string | null;
};

@Injectable()
export class SearchArtworksService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly aiClient: AiServiceClient,
    private readonly artworkRepository: ArtworkRepository,
    @InjectRepository(SearchQuery) private readonly searchQueryRepository: Repository<SearchQuery>,
  ) {}

  async semantic(query: SearchArtworksQueryDto): Promise<PaginatedResponse<Artwork & { similarity?: number; rankingScore?: number }>> {
    const embedding = await this.aiClient.generateTextEmbedding({ text: query.q });
    const rows = await this.searchEmbedding("artwork_text_embeddings", embedding.embedding, query, "candidate_pool");
    const rankedRows = this.rerankSemantic(rows, query);
    const modelResult = await this.applySemanticModelRerank(query.q, rankedRows);
    const pageRows = this.slicePage(modelResult.rows, query.page, query.limit);
    const items = await this.hydrate(pageRows);

    await this.logSearch(
      "semantic",
      query.q,
      {
        ...query,
        candidateCount: rows.length,
        deterministicAlgorithm: rankingAlgorithms.semanticBusinessRerankV1,
        modelAlgorithm: modelResult.status.model,
        modelVersion: modelResult.status.version,
        modelRerankAttempted: modelResult.status.attempted,
        modelRerankUsed: modelResult.status.used,
        modelRerankError: modelResult.status.error,
        rankingAlgorithm: modelResult.status.used ? rankingAlgorithms.semanticModelBusinessRerankV1 : rankingAlgorithms.semanticBusinessRerankV1,
      },
      modelResult.rows.length,
    );
    return this.toPaginatedResponse(items, modelResult.rows.length, query.page, query.limit);
  }

  async visual(dto: VisualSearchDto): Promise<PaginatedResponse<Artwork & { similarity?: number }>> {
    const embedding = await this.aiClient.generateImageEmbedding({ imageUrl: dto.imageUrl });
    const rows = await this.searchEmbedding("artwork_image_embeddings", embedding.embedding, dto, "page");
    const items = await this.hydrate(rows);

    await this.logSearch("visual", dto.imageUrl, { ...dto }, rows.length);
    return this.toPaginatedResponse(items, rows.length, 1, dto.limit);
  }

  private async searchEmbedding(
    tableName: "artwork_text_embeddings" | "artwork_image_embeddings",
    embedding: number[],
    query: SearchArtworksQueryDto | VisualSearchDto,
    retrievalMode: "candidate_pool" | "page",
  ): Promise<SimilarityRow[]> {
    const params: unknown[] = [this.toVectorLiteral(embedding), ArtworkStatus.Listed, ArtworkVisibility.Public];
    const where = ["a.status = $2", "a.visibility = $3", "a.deleted_at IS NULL"];

    if ("categoryId" in query && query.categoryId) {
      params.push(query.categoryId);
      where.push(`acm.category_id = $${params.length}`);
    }
    if (query.culture) {
      params.push(`%${query.culture}%`);
      where.push(`a.culture ILIKE $${params.length}`);
    }
    if (query.originCountry) {
      params.push(query.originCountry);
      where.push(`a.origin_country = $${params.length}`);
    }
    if ("originRegion" in query && query.originRegion) {
      params.push(`%${query.originRegion}%`);
      where.push(`a.origin_region ILIKE $${params.length}`);
    }
    if ("priceMin" in query && query.priceMin) {
      params.push(query.priceMin);
      where.push(`a.price_amount >= $${params.length}`);
    }
    if (query.priceMax) {
      params.push(query.priceMax);
      where.push(`a.price_amount <= $${params.length}`);
    }
    if ("currency" in query && query.currency) {
      params.push(query.currency.toUpperCase());
      where.push(`a.price_currency = $${params.length}`);
    }

    const candidateLimit = retrievalMode === "candidate_pool" ? Math.min(Math.max((query.limit ?? 20) * 10, 100), 250) : (query.limit ?? 20);
    params.push(candidateLimit);

    await this.dataSource.query(`SET ivfflat.probes = 100`);
    const rows = await this.dataSource.query<SimilarityRow[]>(
      `
        WITH candidates AS (
          SELECT embedding_table.artwork_id,
                 embedding_table.embedding <=> $1::vector AS distance
          FROM ${tableName} embedding_table
          ORDER BY embedding_table.embedding <=> $1::vector
          LIMIT 250
        )
        SELECT candidates.artwork_id,
               (1 - candidates.distance)::text AS similarity,
               candidates.distance::text AS distance,
               a.status AS artwork_status,
               a.visibility AS artwork_visibility,
               a.deleted_at AS artwork_deleted_at,
               a.created_at AS artwork_created_at,
               artist.verification_status AS artist_verification_status,
               verification.status AS artwork_verification_status,
               verification.verification_score::text AS verification_score,
               COALESCE(array_remove(array_agg(DISTINCT category.name), NULL), '{}') AS category_names,
               COALESCE(metadata.tags, '[]'::jsonb) AS ai_tags,
               a.title,
               a.description,
               a.story,
               a.culture,
               a.origin_country,
               a.origin_region,
               a.materials
        FROM candidates
        JOIN artworks a ON a.id = candidates.artwork_id
        JOIN artist_profiles artist ON artist.id = a.artist_id
        LEFT JOIN artwork_verifications verification ON verification.artwork_id = a.id
        LEFT JOIN artwork_category_map acm ON acm.artwork_id = a.id
        LEFT JOIN artwork_categories category ON category.id = acm.category_id
        LEFT JOIN artwork_ai_metadata metadata ON metadata.artwork_id = a.id
        WHERE ${where.join(" AND ")}
        GROUP BY candidates.artwork_id,
                 candidates.distance,
                 a.status,
                 a.visibility,
                 a.deleted_at,
                 a.created_at,
                 artist.verification_status,
                 verification.status,
                 verification.verification_score,
                 metadata.tags,
                 a.title,
                 a.description,
                 a.story,
                 a.culture,
                 a.origin_country,
                 a.origin_region,
                 a.materials
        ORDER BY candidates.distance ASC
        LIMIT $${params.length}
      `,
      params,
    );

    return rows;
  }

  private rerankSemantic(rows: SimilarityRow[], query: SearchArtworksQueryDto): Array<SimilarityRow & { rankingScore: number; deterministicScore: number }> {
    const providedFilterCount = this.countProvidedStructuredFilters(query);
    const filterMatchScore = scoreStructuredFilterMatch(providedFilterCount, providedFilterCount);

    return rows
      .map((row) => {
        const score = scoreSemanticBusinessRerankV1({
          semanticSimilarity: row.similarity,
          filterMatchScore,
          provenanceVerificationScore: scoreArtworkVerification(row.artwork_verification_status, row.verification_score),
          freshnessScore: scoreFreshness(row.artwork_created_at),
          artistVerificationScore: scoreArtistVerification(row.artist_verification_status),
          availabilityScore: scoreAvailability(row.artwork_status, row.artwork_visibility, row.artwork_deleted_at),
        });

        return { ...row, deterministicScore: score.finalScore, rankingScore: score.finalScore };
      })
      .sort((left, right) => right.rankingScore - left.rankingScore || Number(right.similarity) - Number(left.similarity) || left.artwork_id.localeCompare(right.artwork_id));
  }

  private async applySemanticModelRerank(queryText: string, rows: Array<SimilarityRow & { rankingScore: number; deterministicScore: number }>): Promise<{
    rows: Array<SimilarityRow & { rankingScore: number; deterministicScore: number; modelRelevanceScore?: number | null; modelConfidence?: number | null }>;
    status: ModelRerankStatus;
  }> {
    const candidates = rows.slice(0, 50);
    if (!candidates.length) {
      return { rows, status: { attempted: false, used: false, model: null, version: null, error: null } };
    }

    try {
      const response = await this.aiClient.rerankArtworks({
        task: "semantic_search",
        query: queryText,
        source_artwork: null,
        candidates: candidates.map((candidate) => this.toRerankCandidate(candidate, candidate.deterministicScore)),
      });
      return { rows: this.blendSemanticModelScores(rows, response), status: { attempted: true, used: true, model: response.model, version: response.version, error: null } };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { rows, status: { attempted: true, used: false, model: null, version: null, error: message } };
    }
  }

  private blendSemanticModelScores(rows: Array<SimilarityRow & { rankingScore: number; deterministicScore: number }>, response: RerankArtworksResponse): Array<SimilarityRow & { rankingScore: number; deterministicScore: number; modelRelevanceScore?: number | null; modelConfidence?: number | null }> {
    const scores = new Map(response.scores.map((score) => [score.id, score]));
    return rows
      .map((row) => {
        const modelScore = scores.get(row.artwork_id);
        const blended = blendModelBusinessRerank({
          algorithm: rankingAlgorithms.semanticModelBusinessRerankV1,
          deterministicScore: row.deterministicScore,
          modelRelevanceScore: modelScore?.model_relevance_score,
          modelConfidence: modelScore?.confidence,
          deterministicWeight: 0.7,
          modelWeight: 0.3,
        });

        return {
          ...row,
          rankingScore: blended.finalScore,
          modelRelevanceScore: blended.modelRelevanceScore,
          modelConfidence: blended.modelConfidence,
        };
      })
      .sort((left, right) => right.rankingScore - left.rankingScore || Number(right.similarity) - Number(left.similarity) || left.artwork_id.localeCompare(right.artwork_id));
  }

  private toRerankCandidate(row: SimilarityRow, deterministicScore: number): RerankArtworkCandidate {
    return {
      id: row.artwork_id,
      title: row.title,
      description: row.description,
      story: row.story,
      culture: row.culture,
      origin_country: row.origin_country,
      origin_region: row.origin_region,
      materials: row.materials,
      categories: row.category_names ?? [],
      ai_tags: row.ai_tags ?? [],
      deterministic_score: deterministicScore,
    };
  }

  private slicePage<T>(items: T[], page: number, limit: number): T[] {
    return items.slice((page - 1) * limit, page * limit);
  }

  private countProvidedStructuredFilters(query: SearchArtworksQueryDto): number {
    return [query.categoryId, query.culture, query.originCountry, query.originRegion, query.priceMin, query.priceMax, query.currency].filter((value) => value !== undefined && value !== null && value !== "").length;
  }

  private async hydrate(rows: ScoredSimilarityRow[]): Promise<Array<Artwork & { similarity?: number; rankingScore?: number }>> {
    const items: Array<Artwork & { similarity?: number; rankingScore?: number }> = [];

    for (const row of rows) {
      const artwork = await this.artworkRepository.findByIdWithPresentation(row.artwork_id);
      if (artwork) {
        items.push(Object.assign(artwork, { similarity: Number(row.similarity), rankingScore: row.rankingScore }));
      }
    }

    return items;
  }

  private async logSearch(searchType: string, queryText: string, filters: Record<string, unknown>, resultCount: number): Promise<void> {
    await this.searchQueryRepository.save(
      this.searchQueryRepository.create({
        userId: null,
        query: queryText,
        searchType,
        filters: { ...filters },
        resultCount,
      }),
    );
  }

  private toPaginatedResponse<T>(items: T[], totalItems: number, page: number, limit: number): PaginatedResponse<T> {
    const totalPages = Math.ceil(totalItems / limit);

    return {
      items,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  private toVectorLiteral(embedding: number[]): string {
    return `[${embedding.join(",")}]`;
  }
}
