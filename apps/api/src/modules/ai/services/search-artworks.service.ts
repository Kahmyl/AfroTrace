import { Injectable } from "@nestjs/common";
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
import { AiServiceClient } from "../clients/ai-service.client";

type SimilarityRow = {
  artwork_id: string;
  similarity: string;
  distance: string;
};

@Injectable()
export class SearchArtworksService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly aiClient: AiServiceClient,
    private readonly artworkRepository: ArtworkRepository,
    @InjectRepository(SearchQuery) private readonly searchQueryRepository: Repository<SearchQuery>,
  ) {}

  async semantic(query: SearchArtworksQueryDto): Promise<PaginatedResponse<Artwork & { similarity?: number }>> {
    const embedding = await this.aiClient.generateTextEmbedding({ text: query.q });
    const rows = await this.searchEmbedding("artwork_text_embeddings", embedding.embedding, query);
    const items = await this.hydrate(rows);

    await this.logSearch("semantic", query.q, { ...query }, rows.length);
    return this.toPaginatedResponse(items, rows.length, query.page, query.limit);
  }

  async visual(dto: VisualSearchDto): Promise<PaginatedResponse<Artwork & { similarity?: number }>> {
    const embedding = await this.aiClient.generateImageEmbedding({ imageUrl: dto.imageUrl });
    const rows = await this.searchEmbedding("artwork_image_embeddings", embedding.embedding, dto);
    const items = await this.hydrate(rows);

    await this.logSearch("visual", dto.imageUrl, { ...dto }, rows.length);
    return this.toPaginatedResponse(items, rows.length, 1, dto.limit);
  }

  private async searchEmbedding(tableName: "artwork_text_embeddings" | "artwork_image_embeddings", embedding: number[], query: SearchArtworksQueryDto | VisualSearchDto): Promise<SimilarityRow[]> {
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

    const page = "page" in query ? (query.page ?? 1) : 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;
    params.push(limit, offset);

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
               candidates.distance::text AS distance
        FROM candidates
        JOIN artworks a ON a.id = candidates.artwork_id
        LEFT JOIN artwork_category_map acm ON acm.artwork_id = a.id
        WHERE ${where.join(" AND ")}
        GROUP BY candidates.artwork_id, candidates.distance
        ORDER BY candidates.distance ASC
        LIMIT $${params.length - 1}
        OFFSET $${params.length}
      `,
      params,
    );

    return rows;
  }

  private async hydrate(rows: SimilarityRow[]): Promise<Array<Artwork & { similarity?: number }>> {
    const items: Array<Artwork & { similarity?: number }> = [];

    for (const row of rows) {
      const artwork = await this.artworkRepository.findByIdWithPresentation(row.artwork_id);
      if (artwork) {
        items.push(Object.assign(artwork, { similarity: Number(row.similarity) }));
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
