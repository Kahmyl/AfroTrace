import { createHash } from "crypto";
import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Job } from "bullmq";
import { Pool } from "pg";
import { AiServiceClient } from "../clients/ai-service.client";

type VerificationJobData = {
  artworkId?: string;
  artistProfileId?: string;
  eventName?: string;
  eventPayload?: Record<string, unknown>;
  actorId?: string | null;
  requestId?: string;
  correlationId?: string;
};

type ArtworkForVerification = {
  id: string;
  artist_id: string;
  status: string;
  title: string;
  description: string | null;
  story: string | null;
  price_amount: number;
  culture: string | null;
  origin_country: string | null;
  origin_region: string | null;
  materials: string | null;
  artist_verification_status: string;
  category_count: string;
  ai_metadata_count: string;
  media_id: string | null;
  image_url: string | null;
};

const perceptualDistanceThreshold = 6;
const visualSimilarityThreshold = 0.92;
const textSimilarityThreshold = 0.9;

@Injectable()
export class VerificationWorkerService implements OnModuleDestroy {
  private readonly logger = new Logger(VerificationWorkerService.name);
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

  async generateImageHashes(job: Job<VerificationJobData>): Promise<void> {
    const artworkId = this.requireArtworkId(job);
    const processingJobId = await this.createProcessingJob(artworkId, "generate_image_hashes", job);
    try {
      await this.markProcessingJobStarted(processingJobId, job);
      const artwork = await this.findArtwork(artworkId);
      if (!artwork?.image_url) {
        await this.markProcessingJobCompleted(processingJobId, { skipped: "primary_image_missing" });
        return;
      }

      const hashes = await this.aiClient.generateImageHashes(artwork.image_url);
      await this.pool.query(
        `
          INSERT INTO artwork_image_hashes (
            artwork_id, media_id, image_url, sha256_hash, perceptual_hash, average_hash,
            difference_hash, width, height, mime_type, file_size_bytes
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (artwork_id, image_url)
          DO UPDATE SET media_id = EXCLUDED.media_id,
                        sha256_hash = EXCLUDED.sha256_hash,
                        perceptual_hash = EXCLUDED.perceptual_hash,
                        average_hash = EXCLUDED.average_hash,
                        difference_hash = EXCLUDED.difference_hash,
                        width = EXCLUDED.width,
                        height = EXCLUDED.height,
                        mime_type = EXCLUDED.mime_type,
                        file_size_bytes = EXCLUDED.file_size_bytes,
                        created_at = now()
        `,
        [artworkId, artwork.media_id, artwork.image_url, hashes.sha256_hash, hashes.perceptual_hash, hashes.average_hash, hashes.difference_hash, hashes.width, hashes.height, hashes.mime_type, hashes.file_size_bytes],
      );
      await this.createArtworkProvenance(artworkId, "artwork_image_hash_generated", job, { imageUrl: artwork.image_url, sha256Hash: hashes.sha256_hash });
      await this.refreshVerificationScore(artworkId);
      await this.markProcessingJobCompleted(processingJobId, { imageUrl: artwork.image_url });
    } catch (error) {
      await this.markProcessingJobFailed(processingJobId, error);
      throw error;
    }
  }

  async validateArtworkMetadata(job: Job<VerificationJobData>): Promise<void> {
    const artworkId = this.requireArtworkId(job);
    const processingJobId = await this.createProcessingJob(artworkId, "validate_artwork_metadata", job);
    try {
      await this.markProcessingJobStarted(processingJobId, job);
      const artwork = await this.findArtwork(artworkId);
      if (!artwork) {
        await this.markProcessingJobCompleted(processingJobId, { skipped: "artwork_not_found" });
        return;
      }

      const errors: string[] = [];
      const titleValid = artwork.title.trim().length > 0;
      const descriptionValid = Boolean((artwork.description ?? artwork.story ?? "").trim());
      const taxonomyPresent = Boolean(artwork.culture || artwork.origin_country || artwork.origin_region || artwork.materials);
      const categoryValid = Number(artwork.category_count) > 0 || taxonomyPresent;
      const imageValid = Boolean(artwork.image_url);
      const priceValid = artwork.price_amount > 0;
      const culturalClaimsReviewed = Boolean(artwork.culture || artwork.origin_country || artwork.origin_region || artwork.materials);
      const aiMetadataReviewed = Number(artwork.ai_metadata_count) > 0;
      if (!titleValid) errors.push("title_missing");
      if (!descriptionValid) errors.push("description_or_story_missing");
      if (!categoryValid) errors.push("category_missing");
      if (!imageValid) errors.push("primary_image_missing");
      if (!priceValid) errors.push("price_invalid");
      if (!culturalClaimsReviewed) errors.push("culture_origin_or_materials_missing");
      if (!aiMetadataReviewed) errors.push("ai_metadata_missing");

      await this.pool.query(
        `
          INSERT INTO artwork_metadata_validations (
            artwork_id, title_valid, description_valid, category_valid, image_valid, price_valid,
            cultural_claims_reviewed, ai_metadata_reviewed, validation_errors, validated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, now())
          ON CONFLICT (artwork_id)
          DO UPDATE SET title_valid = EXCLUDED.title_valid,
                        description_valid = EXCLUDED.description_valid,
                        category_valid = EXCLUDED.category_valid,
                        image_valid = EXCLUDED.image_valid,
                        price_valid = EXCLUDED.price_valid,
                        cultural_claims_reviewed = EXCLUDED.cultural_claims_reviewed,
                        ai_metadata_reviewed = EXCLUDED.ai_metadata_reviewed,
                        validation_errors = EXCLUDED.validation_errors,
                        validated_at = now(),
                        updated_at = now()
        `,
        [artworkId, titleValid, descriptionValid, categoryValid, imageValid, priceValid, culturalClaimsReviewed, aiMetadataReviewed, JSON.stringify(errors)],
      );
      await this.refreshVerificationScore(artworkId);
      await this.markProcessingJobCompleted(processingJobId, { errors });
    } catch (error) {
      await this.markProcessingJobFailed(processingJobId, error);
      throw error;
    }
  }

  async runDuplicateCheck(job: Job<VerificationJobData>): Promise<void> {
    const artworkId = this.requireArtworkId(job);
    const processingJobId = await this.createProcessingJob(artworkId, "run_duplicate_check", job);
    try {
      await this.markProcessingJobStarted(processingJobId, job);
      const matches: Array<Record<string, unknown>> = [];
      const hash = await this.pool.query<{ sha256_hash: string; perceptual_hash: string | null }>(`SELECT sha256_hash, perceptual_hash FROM artwork_image_hashes WHERE artwork_id = $1 ORDER BY created_at DESC LIMIT 1`, [artworkId]);
      const currentHash = hash.rows[0];

      if (currentHash) {
        const exactMatches = await this.pool.query<{ artwork_id: string }>(`SELECT artwork_id FROM artwork_image_hashes WHERE artwork_id <> $1 AND sha256_hash = $2`, [artworkId, currentHash.sha256_hash]);
        for (const row of exactMatches.rows) matches.push({ artwork_id: row.artwork_id, match_type: "sha256", score: 1, reason: "Exact SHA-256 file hash match" });

        if (currentHash.perceptual_hash) {
          const candidates = await this.pool.query<{ artwork_id: string; perceptual_hash: string }>(`SELECT artwork_id, perceptual_hash FROM artwork_image_hashes WHERE artwork_id <> $1 AND perceptual_hash IS NOT NULL`, [artworkId]);
          for (const candidate of candidates.rows) {
            const distance = this.hexHammingDistance(currentHash.perceptual_hash, candidate.perceptual_hash);
            if (distance <= perceptualDistanceThreshold) {
              matches.push({ artwork_id: candidate.artwork_id, match_type: "perceptual_hash", distance, reason: "Perceptual hash distance below threshold" });
            }
          }
        }
      }

      await this.pool.query(`SET ivfflat.probes = 100`);
      const visual = await this.pool.query<{ artwork_id: string; similarity: string }>(
        `
          SELECT target.artwork_id, (1 - (target.embedding <=> source.embedding))::text AS similarity
          FROM artwork_image_embeddings source
          JOIN artwork_image_embeddings target ON target.artwork_id <> source.artwork_id
          JOIN artworks artwork ON artwork.id = target.artwork_id
          WHERE source.artwork_id = $1 AND artwork.deleted_at IS NULL
          ORDER BY target.embedding <=> source.embedding
          LIMIT 10
        `,
        [artworkId],
      );
      for (const row of visual.rows) {
        const score = Number(row.similarity);
        if (score >= visualSimilarityThreshold) matches.push({ artwork_id: row.artwork_id, match_type: "visual_similarity", score, reason: "CLIP image embedding similarity above threshold" });
      }

      const text = await this.pool.query<{ artwork_id: string; similarity: string }>(
        `
          SELECT target.artwork_id, (1 - (target.embedding <=> source.embedding))::text AS similarity
          FROM artwork_text_embeddings source
          JOIN artwork_text_embeddings target ON target.artwork_id <> source.artwork_id
          JOIN artworks artwork ON artwork.id = target.artwork_id
          WHERE source.artwork_id = $1 AND artwork.deleted_at IS NULL
          ORDER BY target.embedding <=> source.embedding
          LIMIT 10
        `,
        [artworkId],
      );
      for (const row of text.rows) {
        const score = Number(row.similarity);
        if (score >= textSimilarityThreshold) matches.push({ artwork_id: row.artwork_id, match_type: "text_similarity", score, reason: "Text embedding similarity above threshold" });
      }

      const highest = matches.reduce((value, match) => Math.max(value, typeof match.score === "number" ? match.score : 0), 0);
      const status = currentHash || visual.rows.length || text.rows.length ? (matches.length ? "flagged" : "passed") : "partial";
      await this.pool.query(
        `
          INSERT INTO artwork_duplicate_checks (
            artwork_id, status, exact_hash_match, perceptual_match, visual_similarity_match,
            text_similarity_match, highest_similarity_score, matched_artworks
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
          ON CONFLICT (artwork_id)
          DO UPDATE SET status = EXCLUDED.status,
                        exact_hash_match = EXCLUDED.exact_hash_match,
                        perceptual_match = EXCLUDED.perceptual_match,
                        visual_similarity_match = EXCLUDED.visual_similarity_match,
                        text_similarity_match = EXCLUDED.text_similarity_match,
                        highest_similarity_score = EXCLUDED.highest_similarity_score,
                        matched_artworks = EXCLUDED.matched_artworks,
                        created_at = now()
        `,
        [
          artworkId,
          status,
          matches.some((match) => match.match_type === "sha256"),
          matches.some((match) => match.match_type === "perceptual_hash"),
          matches.some((match) => match.match_type === "visual_similarity"),
          matches.some((match) => match.match_type === "text_similarity"),
          highest ? highest.toFixed(6) : null,
          JSON.stringify(matches),
        ],
      );
      await this.createArtworkProvenance(artworkId, "artwork_duplicate_check_completed", job, { status, matchedCount: matches.length });
      await this.refreshVerificationScore(artworkId);
      await this.markProcessingJobCompleted(processingJobId, { status, matchedCount: matches.length });
    } catch (error) {
      await this.markProcessingJobFailed(processingJobId, error);
      throw error;
    }
  }

  async createProvenanceFromEvent(job: Job<VerificationJobData>): Promise<void> {
    const eventName = job.data.eventName;
    if (!eventName) return;
    if (job.data.artworkId) {
      await this.createArtworkProvenance(job.data.artworkId, eventName.replaceAll(".", "_"), job, job.data.eventPayload ?? {});
      return;
    }
    if (job.data.artistProfileId) {
      await this.createArtistProvenance(job.data.artistProfileId, eventName.replaceAll(".", "_"), job, job.data.eventPayload ?? {});
    }
  }

  async refreshVerificationScore(artworkId: string): Promise<void> {
    const checks = await this.pool.query<{
      artist_verified: boolean;
      metadata_valid: boolean;
      image_hash_valid: boolean;
      duplicate_check_passed: boolean;
      admin_approved: boolean;
    }>(
      `
        SELECT
          artist.verification_status = 'verified' AS artist_verified,
          COALESCE(
            metadata.title_valid
            AND metadata.description_valid
            AND (
              metadata.category_valid
              OR artwork.culture IS NOT NULL
              OR artwork.origin_country IS NOT NULL
              OR artwork.origin_region IS NOT NULL
              OR artwork.materials IS NOT NULL
            )
            AND metadata.image_valid
            AND metadata.price_valid
            AND metadata.cultural_claims_reviewed
            AND metadata.ai_metadata_reviewed
            AND NOT EXISTS (
              SELECT 1
              FROM jsonb_array_elements_text(metadata.validation_errors) AS validation_error(value)
              WHERE validation_error.value <> 'category_missing'
                 OR NOT (
                   artwork.culture IS NOT NULL
                   OR artwork.origin_country IS NOT NULL
                   OR artwork.origin_region IS NOT NULL
                   OR artwork.materials IS NOT NULL
                 )
            ),
            false
          ) AS metadata_valid,
          EXISTS (SELECT 1 FROM artwork_image_hashes hashes WHERE hashes.artwork_id = artwork.id) AS image_hash_valid,
          COALESCE(duplicate.status IN ('passed', 'cleared'), false) AS duplicate_check_passed,
          COALESCE(existing.status = 'verified', false) AS admin_approved
        FROM artworks artwork
        JOIN artist_profiles artist ON artist.id = artwork.artist_id
        LEFT JOIN artwork_metadata_validations metadata ON metadata.artwork_id = artwork.id
        LEFT JOIN artwork_duplicate_checks duplicate ON duplicate.artwork_id = artwork.id
        LEFT JOIN artwork_verifications existing ON existing.artwork_id = artwork.id
        WHERE artwork.id = $1
      `,
      [artworkId],
    );
    const row = checks.rows[0];
    if (!row) return;
    const score = (row.artist_verified ? 0.25 : 0) + (row.metadata_valid ? 0.2 : 0) + (row.image_hash_valid ? 0.15 : 0) + (row.duplicate_check_passed ? 0.2 : 0) + (row.admin_approved ? 0.2 : 0);
    await this.pool.query(
      `
        INSERT INTO artwork_verifications (artwork_id, status, artist_verified, metadata_valid, image_hash_valid, duplicate_check_passed, verification_score)
        VALUES ($1, 'pending', $2, $3, $4, $5, $6)
        ON CONFLICT (artwork_id)
        DO UPDATE SET artist_verified = EXCLUDED.artist_verified,
                      metadata_valid = EXCLUDED.metadata_valid,
                      image_hash_valid = EXCLUDED.image_hash_valid,
                      duplicate_check_passed = EXCLUDED.duplicate_check_passed,
                      verification_score = EXCLUDED.verification_score,
                      updated_at = now()
      `,
      [artworkId, row.artist_verified, row.metadata_valid, row.image_hash_valid, row.duplicate_check_passed, score.toFixed(4)],
    );
  }

  private async findArtwork(artworkId: string): Promise<ArtworkForVerification | null> {
    const result = await this.pool.query<ArtworkForVerification>(
      `
        SELECT artwork.id,
               artwork.artist_id,
               artwork.status,
               artwork.title,
               artwork.description,
               artwork.story,
               artwork.price_amount,
               artwork.culture,
               artwork.origin_country,
               artwork.origin_region,
               artwork.materials,
               artist.verification_status AS artist_verification_status,
               COUNT(DISTINCT category_map.category_id)::text AS category_count,
               COUNT(DISTINCT ai_metadata.id)::text AS ai_metadata_count,
               media.id AS media_id,
               media.secure_url AS image_url
        FROM artworks artwork
        JOIN artist_profiles artist ON artist.id = artwork.artist_id
        LEFT JOIN artwork_category_map category_map ON category_map.artwork_id = artwork.id
        LEFT JOIN artwork_ai_metadata ai_metadata ON ai_metadata.artwork_id = artwork.id
        LEFT JOIN LATERAL (
          SELECT id, secure_url
          FROM artwork_media
          WHERE artwork_id = artwork.id
          ORDER BY is_primary DESC, position ASC
          LIMIT 1
        ) media ON true
        WHERE artwork.id = $1 AND artwork.deleted_at IS NULL
        GROUP BY artwork.id, artist.id, media.id, media.secure_url
      `,
      [artworkId],
    );
    return result.rows[0] ?? null;
  }

  private async createArtworkProvenance(artworkId: string, eventType: string, job: Job<VerificationJobData>, eventData: Record<string, unknown>): Promise<void> {
    const previous = await this.pool.query<{ record_hash: string }>(`SELECT record_hash FROM provenance_records WHERE artwork_id = $1 ORDER BY created_at DESC LIMIT 1`, [artworkId]);
    const previousHash = previous.rows[0]?.record_hash ?? null;
    const createdAt = new Date();
    const recordHash = this.hash({ artworkId, eventType, eventData, previousRecordHash: previousHash, createdAt: createdAt.toISOString() });
    await this.pool.query(
      `
        INSERT INTO provenance_records (artwork_id, event_type, actor_user_id, event_data, previous_record_hash, record_hash, created_at)
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
      `,
      [artworkId, eventType, job.data.actorId ?? null, JSON.stringify(eventData), previousHash, recordHash, createdAt],
    );
  }

  private async createArtistProvenance(artistProfileId: string, eventType: string, job: Job<VerificationJobData>, eventData: Record<string, unknown>): Promise<void> {
    const previous = await this.pool.query<{ record_hash: string }>(`SELECT record_hash FROM provenance_records WHERE artist_profile_id = $1 ORDER BY created_at DESC LIMIT 1`, [artistProfileId]);
    const previousHash = previous.rows[0]?.record_hash ?? null;
    const createdAt = new Date();
    const recordHash = this.hash({ artistProfileId, eventType, eventData, previousRecordHash: previousHash, createdAt: createdAt.toISOString() });
    await this.pool.query(
      `
        INSERT INTO provenance_records (artist_profile_id, event_type, actor_user_id, event_data, previous_record_hash, record_hash, created_at)
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7)
      `,
      [artistProfileId, eventType, job.data.actorId ?? null, JSON.stringify(eventData), previousHash, recordHash, createdAt],
    );
  }

  private async createProcessingJob(artworkId: string, jobType: string, job: Job<VerificationJobData>): Promise<string> {
    const result = await this.pool.query<{ id: string }>(
      `
        INSERT INTO ai_processing_jobs (artwork_id, job_type, status, attempts, metadata)
        VALUES ($1, $2, 'queued', $3, $4::jsonb)
        RETURNING id
      `,
      [artworkId, jobType, job.attemptsMade, JSON.stringify({ bullJobId: job.id, bullJobName: job.name, requestId: job.data.requestId, correlationId: job.data.correlationId })],
    );
    return result.rows[0].id;
  }

  private async markProcessingJobStarted(id: string, job: Job<VerificationJobData>): Promise<void> {
    await this.pool.query(`UPDATE ai_processing_jobs SET status = 'processing', attempts = $2, started_at = COALESCE(started_at, now()), updated_at = now() WHERE id = $1`, [id, job.attemptsMade]);
  }

  private async markProcessingJobCompleted(id: string, metadata: Record<string, unknown>): Promise<void> {
    await this.pool.query(`UPDATE ai_processing_jobs SET status = 'completed', metadata = metadata || $2::jsonb, completed_at = now(), updated_at = now() WHERE id = $1`, [id, JSON.stringify(metadata)]);
  }

  private async markProcessingJobFailed(id: string, error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error({ message: "verification job failed", processingJobId: id, error: message });
    await this.pool.query(`UPDATE ai_processing_jobs SET status = 'failed', last_error = $2, failed_at = now(), updated_at = now() WHERE id = $1`, [id, message]);
  }

  private requireArtworkId(job: Job<VerificationJobData>): string {
    if (!job.data.artworkId) throw new Error("Verification job requires artworkId.");
    return job.data.artworkId;
  }

  private hexHammingDistance(left: string, right: string): number {
    const length = Math.min(left.length, right.length);
    let distance = Math.abs(left.length - right.length) * 4;
    for (let index = 0; index < length; index += 1) {
      distance += (Number.parseInt(left[index], 16) ^ Number.parseInt(right[index], 16)).toString(2).replaceAll("0", "").length;
    }
    return distance;
  }

  private hash(value: unknown): string {
    return createHash("sha256").update(this.stableStringify(value)).digest("hex");
  }

  private stableStringify(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map((item) => this.stableStringify(item)).join(",")}]`;
    if (value && typeof value === "object") {
      return `{${Object.keys(value as Record<string, unknown>).sort().map((key) => `${JSON.stringify(key)}:${this.stableStringify((value as Record<string, unknown>)[key])}`).join(",")}}`;
    }
    return JSON.stringify(value);
  }
}
