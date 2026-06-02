import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  blendModelBusinessRerank,
  rankingAlgorithms,
  scoreArtistVerification,
  scoreArtworkVerification,
  scoreAvailability,
  scoreFreshness,
  scoreTextImageBusinessRerankV1,
} from "@afrotrace/shared-utils";
import { createHash } from "crypto";
import { Pool } from "pg";
import type { Job } from "bullmq";
import { AiServiceClient, RerankArtworkCandidate, RerankArtworksResponse } from "../clients/ai-service.client";

const textModel = "sentence-transformers/all-MiniLM-L6-v2";
const imageModel = "openai/clip-vit-base-patch32";
const deterministicRecommendationAlgorithm = rankingAlgorithms.textImageBusinessRerankV1;
const modelRecommendationAlgorithm = rankingAlgorithms.textImageModelBusinessRerankV1;

type ArtworkAiJobData = {
  artworkId: string;
  requestId?: string;
  correlationId?: string;
};

type ArtworkAiRecord = {
  id: string;
  title: string;
  description: string | null;
  story: string | null;
  culture: string | null;
  origin_country: string | null;
  origin_region: string | null;
  materials: string | null;
  artist_country: string | null;
  artist_region: string | null;
  artist_specialty: string | null;
  category_names: string[];
  primary_image_url: string | null;
  primary_media_id: string | null;
  primary_media_public_id: string | null;
};

type RecommendationCandidateRow = {
  recommended_artwork_id: string;
  text_similarity: string | null;
  image_similarity: string | null;
  artwork_status: string;
  artwork_visibility: string;
  artwork_deleted_at: Date | string | null;
  artwork_created_at: Date | string;
  artist_verification_status: string | null;
  artwork_verification_status: string | null;
  verification_score: string | null;
  title: string;
  description: string | null;
  story: string | null;
  culture: string | null;
  origin_country: string | null;
  origin_region: string | null;
  materials: string | null;
  category_names: string[];
  ai_tags: string[];
};

type RankedRecommendation = {
  recommendedArtworkId: string;
  score: number;
  deterministicScore: number;
  row: RecommendationCandidateRow;
};

@Injectable()
export class ArtworkAiService implements OnModuleDestroy {
  private readonly logger = new Logger(ArtworkAiService.name);
  private readonly pool: Pool;

  constructor(
    config: ConfigService,
    private readonly aiClient: AiServiceClient,
  ) {
    this.pool = new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") });
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  async processArtwork(job: Job<ArtworkAiJobData>): Promise<void> {
    const processingJobId = await this.createProcessingJob(job.data.artworkId, "artwork_ai_processing", job);

    try {
      await this.markProcessingJobStarted(processingJobId, job);
      const artwork = await this.findArtworkForAi(job.data.artworkId);
      if (!artwork) {
        await this.markProcessingJobCompleted(processingJobId, { skipped: "artwork_not_found" });
        return;
      }

      const textPayload = this.buildTextPayload(artwork);
      const textSourceHash = this.hash({
        title: artwork.title,
        description: artwork.description,
        story: artwork.story,
        culture: artwork.culture,
        originCountry: artwork.origin_country,
        originRegion: artwork.origin_region,
        materials: artwork.materials,
        categoryNames: artwork.category_names,
      });

      const textCurrent = await this.hasCurrentTextEmbedding(artwork.id, textSourceHash);
      let embeddingsChanged = false;

      if (!textCurrent) {
        const response = await this.aiClient.generateTextEmbedding(textPayload);
        await this.upsertTextEmbedding(artwork.id, response.embedding, response.model, textSourceHash);
        embeddingsChanged = true;
      }

      if (artwork.primary_image_url) {
        const imageSourceHash = this.hash({
          imageUrl: artwork.primary_image_url,
          mediaId: artwork.primary_media_id,
          publicId: artwork.primary_media_public_id,
        });

        const imageCurrent = await this.hasCurrentImageEmbedding(artwork.id, artwork.primary_image_url, imageSourceHash);
        if (!imageCurrent) {
          const response = await this.aiClient.generateImageEmbedding(artwork.primary_image_url);
          await this.upsertImageEmbedding(artwork.id, artwork.primary_image_url, response.embedding, response.model, imageSourceHash);
          embeddingsChanged = true;
        }
      }

      const metadata = await this.aiClient.suggestMetadata({
        title: artwork.title,
        description: artwork.description,
        story: artwork.story,
        category: artwork.category_names[0] ?? null,
        artist_region: artwork.artist_region,
        artist_country: artwork.artist_country,
        artist_culture: artwork.culture,
        materials: this.splitTerms(artwork.materials),
        themes: artwork.category_names,
      });
      await this.upsertMetadata(artwork.id, metadata);

      if (embeddingsChanged) {
        await this.refreshRecommendations(artwork.id);
      }

      await this.markProcessingJobCompleted(processingJobId, { embeddingsChanged });
    } catch (error) {
      await this.markProcessingJobFailed(processingJobId, error);
      throw error;
    }
  }

  async refreshRecommendations(artworkId: string, job?: Job<ArtworkAiJobData>): Promise<void> {
    const processingJobId = job ? await this.createProcessingJob(artworkId, "artwork_recommendation_refresh", job) : null;

    try {
      if (processingJobId) {
        await this.markProcessingJobStarted(processingJobId, job);
      }
      const sourceArtwork = await this.findArtworkForRecommendationContext(artworkId);

      await this.pool.query(`SET ivfflat.probes = 100`);
      const result = await this.pool.query<RecommendationCandidateRow>(
        `
          WITH text_scores AS (
            SELECT target.artwork_id,
                   1 - (target.embedding <=> source.embedding) AS text_similarity
            FROM artwork_text_embeddings source
            JOIN artwork_text_embeddings target ON target.artwork_id <> source.artwork_id
            JOIN artworks artwork ON artwork.id = target.artwork_id
            WHERE source.artwork_id = $1
              AND artwork.status = 'listed'
              AND artwork.visibility = 'public'
              AND artwork.deleted_at IS NULL
            ORDER BY target.embedding <=> source.embedding
            LIMIT 250
          ),
          image_scores AS (
            SELECT target.artwork_id,
                   1 - (target.embedding <=> source.embedding) AS image_similarity
            FROM artwork_image_embeddings source
            JOIN artwork_image_embeddings target ON target.artwork_id <> source.artwork_id
            JOIN artworks artwork ON artwork.id = target.artwork_id
            WHERE source.artwork_id = $1
              AND artwork.status = 'listed'
              AND artwork.visibility = 'public'
              AND artwork.deleted_at IS NULL
            ORDER BY target.embedding <=> source.embedding
            LIMIT 250
          ),
          candidates AS (
            SELECT COALESCE(text_scores.artwork_id, image_scores.artwork_id) AS artwork_id,
                   text_scores.text_similarity,
                   image_scores.image_similarity
            FROM text_scores
            FULL OUTER JOIN image_scores ON image_scores.artwork_id = text_scores.artwork_id
          )
          SELECT candidates.artwork_id AS recommended_artwork_id,
                 candidates.text_similarity::text,
                 candidates.image_similarity::text,
                 artwork.status AS artwork_status,
                 artwork.visibility AS artwork_visibility,
                 artwork.deleted_at AS artwork_deleted_at,
                 artwork.created_at AS artwork_created_at,
                 artist.verification_status AS artist_verification_status,
                 verification.status AS artwork_verification_status,
                 verification.verification_score::text AS verification_score,
                 artwork.title,
                 artwork.description,
                 artwork.story,
                 artwork.culture,
                 artwork.origin_country,
                 artwork.origin_region,
                 artwork.materials,
                 COALESCE(array_remove(array_agg(DISTINCT category.name), NULL), '{}') AS category_names,
                 COALESCE(metadata.tags, '[]'::jsonb) AS ai_tags
          FROM candidates
          JOIN artworks artwork ON artwork.id = candidates.artwork_id
          JOIN artist_profiles artist ON artist.id = artwork.artist_id
          LEFT JOIN artwork_verifications verification ON verification.artwork_id = artwork.id
          LEFT JOIN artwork_category_map category_map ON category_map.artwork_id = artwork.id
          LEFT JOIN artwork_categories category ON category.id = category_map.category_id
          LEFT JOIN artwork_ai_metadata metadata ON metadata.artwork_id = artwork.id
          WHERE candidates.artwork_id IS NOT NULL
            AND artwork.status = 'listed'
            AND artwork.visibility = 'public'
            AND artwork.deleted_at IS NULL
          GROUP BY candidates.artwork_id,
                   candidates.text_similarity,
                   candidates.image_similarity,
                   artwork.status,
                   artwork.visibility,
                   artwork.deleted_at,
                   artwork.created_at,
                   artist.verification_status,
                   verification.status,
                   verification.verification_score,
                   artwork.title,
                   artwork.description,
                   artwork.story,
                   artwork.culture,
                   artwork.origin_country,
                   artwork.origin_region,
                   artwork.materials,
                   metadata.tags
        `,
        [artworkId],
      );
      const deterministicRecommendations = this.rankRecommendations(result.rows);
      const storedDeterministicRecommendations = deterministicRecommendations.slice(0, 12);
      const modelResult = await this.applyRecommendationModelRerank(sourceArtwork, deterministicRecommendations);
      const storedModelRecommendations = modelResult.recommendations.slice(0, 12);

      const client = await this.pool.connect();
      try {
        await client.query("BEGIN");
        await this.replaceRecommendationRows(client, artworkId, deterministicRecommendationAlgorithm, storedDeterministicRecommendations, "Similar text and visual profile with verified marketplace signals");
        if (modelResult.usedModel) {
          await this.replaceRecommendationRows(client, artworkId, modelRecommendationAlgorithm, storedModelRecommendations, "Model-assisted similar artwork match with marketplace guardrails");
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      if (processingJobId) {
        await this.markProcessingJobCompleted(processingJobId, {
          candidateCount: result.rows.length,
          deterministicRecommendationCount: storedDeterministicRecommendations.length,
          modelRecommendationCount: modelResult.usedModel ? storedModelRecommendations.length : 0,
          deterministicAlgorithm: deterministicRecommendationAlgorithm,
          modelAlgorithm: modelResult.model,
          modelVersion: modelResult.version,
          modelRerankUsed: modelResult.usedModel,
          modelRerankError: modelResult.error,
          algorithm: modelResult.usedModel ? modelRecommendationAlgorithm : deterministicRecommendationAlgorithm,
        });
      }
    } catch (error) {
      if (processingJobId) {
        await this.markProcessingJobFailed(processingJobId, error);
      }
      throw error;
    }
  }

  private rankRecommendations(rows: RecommendationCandidateRow[]): RankedRecommendation[] {
    return rows
      .map((row) => {
        const score = scoreTextImageBusinessRerankV1({
          textSimilarity: row.text_similarity,
          imageSimilarity: row.image_similarity,
          filterMatchScore: 0.5,
          provenanceVerificationScore: scoreArtworkVerification(row.artwork_verification_status, row.verification_score),
          freshnessScore: scoreFreshness(row.artwork_created_at),
          artistVerificationScore: scoreArtistVerification(row.artist_verification_status),
          availabilityScore: scoreAvailability(row.artwork_status, row.artwork_visibility, row.artwork_deleted_at),
        });

        return {
          recommendedArtworkId: row.recommended_artwork_id,
          score: score.finalScore,
          deterministicScore: score.finalScore,
          row,
        };
      })
      .filter((row) => row.score > 0)
      .sort((left, right) => right.score - left.score || left.recommendedArtworkId.localeCompare(right.recommendedArtworkId));
  }

  private async applyRecommendationModelRerank(
    sourceArtwork: RerankArtworkCandidate | null,
    recommendations: RankedRecommendation[],
  ): Promise<{ recommendations: RankedRecommendation[]; usedModel: boolean; model: string | null; version: string | null; error: string | null }> {
    if (!sourceArtwork || !recommendations.length) {
      return { recommendations, usedModel: false, model: null, version: null, error: null };
    }

    const candidates = recommendations.slice(0, 50);
    try {
      const response = await this.aiClient.rerankArtworks({
        task: "similar_artworks",
        query: null,
        source_artwork: sourceArtwork,
        candidates: candidates.map((recommendation) => this.toRerankCandidate(recommendation.row, recommendation.deterministicScore)),
      });
      return { recommendations: this.blendRecommendationModelScores(recommendations, response), usedModel: true, model: response.model, version: response.version, error: null };
    } catch (error) {
      return { recommendations, usedModel: false, model: null, version: null, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private blendRecommendationModelScores(recommendations: RankedRecommendation[], response: RerankArtworksResponse): RankedRecommendation[] {
    const scores = new Map(response.scores.map((score) => [score.id, score]));
    return recommendations
      .map((recommendation) => {
        const modelScore = scores.get(recommendation.recommendedArtworkId);
        const blended = blendModelBusinessRerank({
          algorithm: modelRecommendationAlgorithm,
          deterministicScore: recommendation.deterministicScore,
          modelRelevanceScore: modelScore?.model_relevance_score,
          modelConfidence: modelScore?.confidence,
          deterministicWeight: 0.75,
          modelWeight: 0.25,
        });
        return { ...recommendation, score: blended.finalScore };
      })
      .sort((left, right) => right.score - left.score || left.recommendedArtworkId.localeCompare(right.recommendedArtworkId));
  }

  private async replaceRecommendationRows(
    client: Pick<Pool, "query">,
    artworkId: string,
    algorithm: string,
    recommendations: RankedRecommendation[],
    reason: string,
  ): Promise<void> {
    await client.query(`DELETE FROM artwork_recommendations WHERE source_artwork_id = $1 AND algorithm = $2`, [artworkId, algorithm]);
    for (const row of recommendations) {
      await client.query(
        `
          INSERT INTO artwork_recommendations (source_artwork_id, recommended_artwork_id, score, reason, algorithm)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (source_artwork_id, recommended_artwork_id, algorithm)
          DO UPDATE SET score = EXCLUDED.score, reason = EXCLUDED.reason, created_at = now()
        `,
        [artworkId, row.recommendedArtworkId, row.score.toFixed(6), reason, algorithm],
      );
    }
  }

  private async findArtworkForRecommendationContext(artworkId: string): Promise<RerankArtworkCandidate | null> {
    const result = await this.pool.query<RecommendationCandidateRow & { deterministic_score?: string }>(
      `
        SELECT artwork.id AS recommended_artwork_id,
               artwork.status AS artwork_status,
               artwork.visibility AS artwork_visibility,
               artwork.deleted_at AS artwork_deleted_at,
               artwork.created_at AS artwork_created_at,
               NULL::text AS text_similarity,
               NULL::text AS image_similarity,
               artist.verification_status AS artist_verification_status,
               verification.status AS artwork_verification_status,
               verification.verification_score::text AS verification_score,
               artwork.title,
               artwork.description,
               artwork.story,
               artwork.culture,
               artwork.origin_country,
               artwork.origin_region,
               artwork.materials,
               COALESCE(array_remove(array_agg(DISTINCT category.name), NULL), '{}') AS category_names,
               COALESCE(metadata.tags, '[]'::jsonb) AS ai_tags
        FROM artworks artwork
        JOIN artist_profiles artist ON artist.id = artwork.artist_id
        LEFT JOIN artwork_verifications verification ON verification.artwork_id = artwork.id
        LEFT JOIN artwork_category_map category_map ON category_map.artwork_id = artwork.id
        LEFT JOIN artwork_categories category ON category.id = category_map.category_id
        LEFT JOIN artwork_ai_metadata metadata ON metadata.artwork_id = artwork.id
        WHERE artwork.id = $1 AND artwork.deleted_at IS NULL
        GROUP BY artwork.id, artist.verification_status, verification.status, verification.verification_score, metadata.tags
      `,
      [artworkId],
    );
    const row = result.rows[0];
    return row ? this.toRerankCandidate(row, 1) : null;
  }

  private toRerankCandidate(row: RecommendationCandidateRow, deterministicScore: number): RerankArtworkCandidate {
    return {
      id: row.recommended_artwork_id,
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

  private async findArtworkForAi(artworkId: string): Promise<ArtworkAiRecord | null> {
    const result = await this.pool.query<ArtworkAiRecord>(
      `
        SELECT artwork.id,
               artwork.title,
               artwork.description,
               artwork.story,
               artwork.culture,
               artwork.origin_country,
               artwork.origin_region,
               artwork.materials,
               artist.country AS artist_country,
               artist.region AS artist_region,
               artist.specialty AS artist_specialty,
               COALESCE(array_remove(array_agg(DISTINCT category.name), NULL), '{}') AS category_names,
               media.secure_url AS primary_image_url,
               media.id AS primary_media_id,
               media.cloudinary_public_id AS primary_media_public_id
        FROM artworks artwork
        JOIN artist_profiles artist ON artist.id = artwork.artist_id
        LEFT JOIN artwork_category_map category_map ON category_map.artwork_id = artwork.id
        LEFT JOIN artwork_categories category ON category.id = category_map.category_id
        LEFT JOIN LATERAL (
          SELECT id, secure_url, cloudinary_public_id
          FROM artwork_media
          WHERE artwork_id = artwork.id
          ORDER BY is_primary DESC, position ASC
          LIMIT 1
        ) media ON true
        WHERE artwork.id = $1 AND artwork.deleted_at IS NULL
        GROUP BY artwork.id, artist.id, media.id, media.secure_url, media.cloudinary_public_id
      `,
      [artworkId],
    );

    return result.rows[0] ?? null;
  }

  private async hasCurrentTextEmbedding(artworkId: string, sourceHash: string): Promise<boolean> {
    const result = await this.pool.query(`SELECT 1 FROM artwork_text_embeddings WHERE artwork_id = $1 AND model = $2 AND source_hash = $3 LIMIT 1`, [artworkId, textModel, sourceHash]);
    return result.rows.length > 0;
  }

  private async hasCurrentImageEmbedding(artworkId: string, imageUrl: string, sourceHash: string): Promise<boolean> {
    const result = await this.pool.query(`SELECT 1 FROM artwork_image_embeddings WHERE artwork_id = $1 AND image_url = $2 AND model = $3 AND source_hash = $4 LIMIT 1`, [artworkId, imageUrl, imageModel, sourceHash]);
    return result.rows.length > 0;
  }

  private async upsertTextEmbedding(artworkId: string, embedding: number[], model: string, sourceHash: string): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO artwork_text_embeddings (artwork_id, embedding, model, source_hash)
        VALUES ($1, $2::vector, $3, $4)
        ON CONFLICT (artwork_id, model)
        DO UPDATE SET embedding = EXCLUDED.embedding, source_hash = EXCLUDED.source_hash, updated_at = now()
      `,
      [artworkId, this.toVectorLiteral(embedding), model, sourceHash],
    );
  }

  private async upsertImageEmbedding(artworkId: string, imageUrl: string, embedding: number[], model: string, sourceHash: string): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO artwork_image_embeddings (artwork_id, image_url, embedding, model, source_hash)
        VALUES ($1, $2, $3::vector, $4, $5)
        ON CONFLICT (artwork_id, image_url, model)
        DO UPDATE SET embedding = EXCLUDED.embedding, source_hash = EXCLUDED.source_hash, updated_at = now()
      `,
      [artworkId, imageUrl, this.toVectorLiteral(embedding), model, sourceHash],
    );
  }

  private async upsertMetadata(artworkId: string, metadata: Awaited<ReturnType<AiServiceClient["suggestMetadata"]>>): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO artwork_ai_metadata (artwork_id, tags, themes, materials, style, culture_hints, suggested_description, confidence_score, model, status)
        VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5, $6::jsonb, $7, $8, $9, 'suggested')
        ON CONFLICT (artwork_id)
        DO UPDATE SET tags = EXCLUDED.tags,
                      themes = EXCLUDED.themes,
                      materials = EXCLUDED.materials,
                      style = EXCLUDED.style,
                      culture_hints = EXCLUDED.culture_hints,
                      suggested_description = EXCLUDED.suggested_description,
                      confidence_score = EXCLUDED.confidence_score,
                      model = EXCLUDED.model,
                      status = 'suggested',
                      updated_at = now()
      `,
      [
        artworkId,
        JSON.stringify(metadata.tags),
        JSON.stringify(metadata.themes),
        JSON.stringify(metadata.materials),
        metadata.style,
        JSON.stringify(metadata.culture_hints),
        metadata.suggested_description,
        metadata.confidence_score,
        metadata.model,
      ],
    );
  }

  private async createProcessingJob(artworkId: string, jobType: string, job: Job<ArtworkAiJobData>): Promise<string> {
    const result = await this.pool.query<{ id: string }>(
      `
        INSERT INTO ai_processing_jobs (artwork_id, job_type, status, attempts, metadata)
        VALUES ($1, $2, 'queued', $3, $4::jsonb)
        RETURNING id
      `,
      [
        artworkId,
        jobType,
        job.attemptsMade,
        JSON.stringify({
          bullJobId: job.id,
          bullJobName: job.name,
          requestId: job.data.requestId,
          correlationId: job.data.correlationId,
        }),
      ],
    );

    return result.rows[0].id;
  }

  private async markProcessingJobStarted(id: string, job?: Job<ArtworkAiJobData>): Promise<void> {
    await this.pool.query(`UPDATE ai_processing_jobs SET status = 'processing', attempts = $2, started_at = COALESCE(started_at, now()), updated_at = now() WHERE id = $1`, [id, job?.attemptsMade ?? 0]);
  }

  private async markProcessingJobCompleted(id: string, metadata: Record<string, unknown>): Promise<void> {
    await this.pool.query(`UPDATE ai_processing_jobs SET status = 'completed', metadata = metadata || $2::jsonb, completed_at = now(), updated_at = now() WHERE id = $1`, [id, JSON.stringify(metadata)]);
  }

  private async markProcessingJobFailed(id: string, error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error({ message: "AI processing job failed", processingJobId: id, error: message });
    await this.pool.query(`UPDATE ai_processing_jobs SET status = 'failed', last_error = $2, failed_at = now(), updated_at = now() WHERE id = $1`, [id, message]);
  }

  private buildTextPayload(artwork: ArtworkAiRecord): string {
    return [
      `Title: ${artwork.title}`,
      artwork.description ? `Description: ${artwork.description}` : null,
      artwork.story ? `Story: ${artwork.story}` : null,
      artwork.category_names.length ? `Categories: ${artwork.category_names.join(", ")}` : null,
      artwork.culture ? `Culture: ${artwork.culture}` : null,
      artwork.origin_country ? `Origin Country: ${artwork.origin_country}` : null,
      artwork.origin_region ? `Origin Region: ${artwork.origin_region}` : null,
      artwork.materials ? `Materials: ${artwork.materials}` : null,
      artwork.artist_region ? `Artist Region: ${artwork.artist_region}` : null,
      artwork.artist_specialty ? `Artist Specialty: ${artwork.artist_specialty}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  }

  private splitTerms(value: string | null): string[] {
    return (value ?? "")
      .split(/[,;/]/)
      .map((term) => term.trim())
      .filter(Boolean);
  }

  private hash(value: unknown): string {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }

  private toVectorLiteral(embedding: number[]): string {
    return `[${embedding.join(",")}]`;
  }
}
