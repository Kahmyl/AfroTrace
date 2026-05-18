import { MigrationInterface, QueryRunner } from "typeorm";

export class AddProvenanceVerification20260517004000 implements MigrationInterface {
  name = "AddProvenanceVerification20260517004000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE artist_verifications (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artist_profile_id uuid NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        submitted_at timestamptz,
        reviewed_at timestamptz,
        reviewed_by uuid,
        verification_notes text,
        rejection_reason text,
        evidence jsonb NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artist_verifications_artist_profile_id FOREIGN KEY (artist_profile_id) REFERENCES artist_profiles(id) ON DELETE CASCADE,
        CONSTRAINT fk_artist_verifications_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_verifications (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        submitted_at timestamptz,
        reviewed_at timestamptz,
        reviewed_by uuid,
        verification_score numeric(5, 4),
        metadata_valid boolean NOT NULL DEFAULT false,
        image_hash_valid boolean NOT NULL DEFAULT false,
        duplicate_check_passed boolean NOT NULL DEFAULT false,
        artist_verified boolean NOT NULL DEFAULT false,
        rejection_reason text,
        admin_notes text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_verifications_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_artwork_verifications_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT uq_artwork_verification UNIQUE (artwork_id),
        CONSTRAINT chk_artwork_verifications_score CHECK (verification_score IS NULL OR verification_score BETWEEN 0 AND 1)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_metadata_validations (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        title_valid boolean NOT NULL DEFAULT false,
        description_valid boolean NOT NULL DEFAULT false,
        category_valid boolean NOT NULL DEFAULT false,
        image_valid boolean NOT NULL DEFAULT false,
        price_valid boolean NOT NULL DEFAULT false,
        cultural_claims_reviewed boolean NOT NULL DEFAULT false,
        ai_metadata_reviewed boolean NOT NULL DEFAULT false,
        validation_errors jsonb NOT NULL DEFAULT '[]',
        validated_by uuid,
        validated_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_metadata_validations_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_artwork_metadata_validations_validated_by FOREIGN KEY (validated_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT uq_artwork_metadata_validation UNIQUE (artwork_id)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_image_hashes (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        media_id uuid,
        image_url text NOT NULL,
        sha256_hash text NOT NULL,
        perceptual_hash text,
        average_hash text,
        difference_hash text,
        width integer,
        height integer,
        mime_type text,
        file_size_bytes bigint,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_image_hashes_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_artwork_image_hashes_media_id FOREIGN KEY (media_id) REFERENCES artwork_media(id) ON DELETE SET NULL,
        CONSTRAINT uq_artwork_image_hash UNIQUE (artwork_id, image_url)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_duplicate_checks (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        exact_hash_match boolean NOT NULL DEFAULT false,
        perceptual_match boolean NOT NULL DEFAULT false,
        visual_similarity_match boolean NOT NULL DEFAULT false,
        text_similarity_match boolean NOT NULL DEFAULT false,
        highest_similarity_score numeric(8, 6),
        matched_artworks jsonb NOT NULL DEFAULT '[]',
        reviewed_by uuid,
        reviewed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_duplicate_checks_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_artwork_duplicate_checks_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT uq_artwork_duplicate_check UNIQUE (artwork_id),
        CONSTRAINT chk_artwork_duplicate_checks_score CHECK (highest_similarity_score IS NULL OR highest_similarity_score >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE provenance_records (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid,
        artist_profile_id uuid,
        event_type text NOT NULL,
        actor_user_id uuid,
        actor_role text,
        event_data jsonb NOT NULL DEFAULT '{}',
        previous_record_hash text,
        record_hash text NOT NULL,
        blockchain_tx_hash text,
        anchored_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_provenance_records_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_provenance_records_artist_profile_id FOREIGN KEY (artist_profile_id) REFERENCES artist_profiles(id) ON DELETE CASCADE,
        CONSTRAINT fk_provenance_records_actor_user_id FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT chk_provenance_records_subject CHECK (artwork_id IS NOT NULL OR artist_profile_id IS NOT NULL)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE verification_review_actions (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        entity_type text NOT NULL,
        entity_id uuid NOT NULL,
        action text NOT NULL,
        performed_by uuid NOT NULL,
        notes text,
        metadata jsonb NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_verification_review_actions_performed_by FOREIGN KEY (performed_by) REFERENCES users(id) ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_artist_verifications_artist_profile_id ON artist_verifications(artist_profile_id)`);
    await queryRunner.query(`CREATE INDEX idx_artist_verifications_status ON artist_verifications(status)`);
    await queryRunner.query(`CREATE INDEX idx_artist_verifications_reviewed_by ON artist_verifications(reviewed_by)`);
    await queryRunner.query(`CREATE INDEX idx_artist_verifications_created_at ON artist_verifications(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_verifications_artwork_id ON artwork_verifications(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_verifications_status ON artwork_verifications(status)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_verifications_reviewed_by ON artwork_verifications(reviewed_by)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_verifications_created_at ON artwork_verifications(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_metadata_validations_artwork_id ON artwork_metadata_validations(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_metadata_validations_validated_by ON artwork_metadata_validations(validated_by)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_image_hashes_artwork_id ON artwork_image_hashes(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_image_hashes_sha256 ON artwork_image_hashes(sha256_hash)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_image_hashes_perceptual ON artwork_image_hashes(perceptual_hash)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_duplicate_checks_artwork_id ON artwork_duplicate_checks(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_duplicate_checks_status ON artwork_duplicate_checks(status)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_duplicate_checks_created_at ON artwork_duplicate_checks(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_provenance_records_artwork_id ON provenance_records(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_provenance_records_artist_profile_id ON provenance_records(artist_profile_id)`);
    await queryRunner.query(`CREATE INDEX idx_provenance_records_event_type ON provenance_records(event_type)`);
    await queryRunner.query(`CREATE INDEX idx_provenance_records_created_at ON provenance_records(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_provenance_records_record_hash ON provenance_records(record_hash)`);
    await queryRunner.query(`CREATE INDEX idx_verification_review_actions_entity ON verification_review_actions(entity_type, entity_id)`);
    await queryRunner.query(`CREATE INDEX idx_verification_review_actions_action ON verification_review_actions(action)`);
    await queryRunner.query(`CREATE INDEX idx_verification_review_actions_performed_by ON verification_review_actions(performed_by)`);
    await queryRunner.query(`CREATE INDEX idx_verification_review_actions_created_at ON verification_review_actions(created_at)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS verification_review_actions`);
    await queryRunner.query(`DROP TABLE IF EXISTS provenance_records`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_duplicate_checks`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_image_hashes`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_metadata_validations`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_verifications`);
    await queryRunner.query(`DROP TABLE IF EXISTS artist_verifications`);
  }
}
