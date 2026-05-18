import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAiDiscovery20260517003000 implements MigrationInterface {
  name = "AddAiDiscovery20260517003000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "vector"`);

    await queryRunner.query(`
      CREATE TABLE artwork_text_embeddings (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        embedding vector(384) NOT NULL,
        model text NOT NULL,
        source_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_text_embeddings_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT uq_artwork_text_embedding_model UNIQUE (artwork_id, model)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_image_embeddings (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        image_url text NOT NULL,
        embedding vector(512) NOT NULL,
        model text NOT NULL,
        source_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_image_embeddings_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT uq_artwork_image_embedding_model UNIQUE (artwork_id, image_url, model)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_ai_metadata (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        tags jsonb NOT NULL DEFAULT '[]',
        themes jsonb NOT NULL DEFAULT '[]',
        materials jsonb NOT NULL DEFAULT '[]',
        style text,
        culture_hints jsonb NOT NULL DEFAULT '[]',
        suggested_description text,
        confidence_score numeric(5, 4),
        model text,
        status text NOT NULL DEFAULT 'suggested',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_ai_metadata_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT uq_artwork_ai_metadata_artwork UNIQUE (artwork_id),
        CONSTRAINT chk_artwork_ai_metadata_confidence CHECK (confidence_score IS NULL OR confidence_score BETWEEN 0 AND 1)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_recommendations (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        source_artwork_id uuid NOT NULL,
        recommended_artwork_id uuid NOT NULL,
        score numeric(8, 6) NOT NULL,
        reason text,
        algorithm text NOT NULL DEFAULT 'text_image_similarity_v1',
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_recommendations_source_artwork_id FOREIGN KEY (source_artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_artwork_recommendations_recommended_artwork_id FOREIGN KEY (recommended_artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT uq_artwork_recommendation UNIQUE (source_artwork_id, recommended_artwork_id, algorithm),
        CONSTRAINT chk_artwork_recommendations_not_self CHECK (source_artwork_id <> recommended_artwork_id),
        CONSTRAINT chk_artwork_recommendations_score CHECK (score >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE search_queries (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid,
        query text,
        search_type text NOT NULL DEFAULT 'semantic',
        filters jsonb NOT NULL DEFAULT '{}',
        result_count integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_search_queries_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT chk_search_queries_result_count CHECK (result_count >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE ai_processing_jobs (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid,
        job_type text NOT NULL,
        status text NOT NULL DEFAULT 'queued',
        attempts integer NOT NULL DEFAULT 0,
        last_error text,
        metadata jsonb NOT NULL DEFAULT '{}',
        started_at timestamptz,
        completed_at timestamptz,
        failed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_ai_processing_jobs_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT chk_ai_processing_jobs_attempts CHECK (attempts >= 0)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_artwork_text_embeddings_artwork_id ON artwork_text_embeddings(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_text_embeddings_model ON artwork_text_embeddings(model)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_text_embeddings_vector ON artwork_text_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_image_embeddings_artwork_id ON artwork_image_embeddings(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_image_embeddings_model ON artwork_image_embeddings(model)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_image_embeddings_vector ON artwork_image_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_ai_metadata_artwork_id ON artwork_ai_metadata(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_ai_metadata_status ON artwork_ai_metadata(status)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_recommendations_source ON artwork_recommendations(source_artwork_id, algorithm, score DESC)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_recommendations_recommended ON artwork_recommendations(recommended_artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_search_queries_user_id ON search_queries(user_id)`);
    await queryRunner.query(`CREATE INDEX idx_search_queries_search_type ON search_queries(search_type)`);
    await queryRunner.query(`CREATE INDEX idx_search_queries_created_at ON search_queries(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_ai_processing_jobs_artwork_id ON ai_processing_jobs(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_ai_processing_jobs_status ON ai_processing_jobs(status)`);
    await queryRunner.query(`CREATE INDEX idx_ai_processing_jobs_job_type ON ai_processing_jobs(job_type)`);
    await queryRunner.query(`CREATE INDEX idx_ai_processing_jobs_created_at ON ai_processing_jobs(created_at)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS ai_processing_jobs`);
    await queryRunner.query(`DROP TABLE IF EXISTS search_queries`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_recommendations`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_ai_metadata`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_image_embeddings`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_text_embeddings`);
  }
}
