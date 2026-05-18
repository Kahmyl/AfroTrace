import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateMarketplaceFoundation20260517000000 implements MigrationInterface {
  name = "CreateMarketplaceFoundation20260517000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "vector"`);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE user_role AS ENUM ('buyer', 'artist', 'admin');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended', 'pending_verification');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE artist_verification_status AS ENUM ('pending', 'under_review', 'verified', 'rejected');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE artwork_status AS ENUM ('draft', 'pending_review', 'approved', 'rejected', 'listed', 'sold', 'archived');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE artwork_visibility AS ENUM ('private', 'public', 'hidden');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE order_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled', 'failed', 'refunded');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_status AS ENUM ('unpaid', 'payment_pending', 'paid', 'failed', 'refunded');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE reviewable_type AS ENUM ('artist', 'artwork');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE review_status AS ENUM ('pending', 'approved', 'rejected', 'needs_changes');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        first_name varchar(100) NOT NULL,
        last_name varchar(100) NOT NULL,
        email varchar(320) NOT NULL,
        password_hash varchar(255) NOT NULL,
        role user_role NOT NULL,
        wallet_address varchar(128),
        email_verified_at timestamptz,
        status user_status NOT NULL DEFAULT 'pending_verification',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz,
        CONSTRAINT uq_users_email UNIQUE (email),
        CONSTRAINT uq_users_wallet_address UNIQUE (wallet_address)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artist_profiles (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL,
        display_name varchar(160) NOT NULL,
        bio text,
        country varchar(100),
        region varchar(100),
        specialty varchar(160),
        verification_status artist_verification_status NOT NULL DEFAULT 'pending',
        verified_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_artist_profiles_user_id UNIQUE (user_id),
        CONSTRAINT fk_artist_profiles_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_categories (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        name varchar(120) NOT NULL,
        slug varchar(140) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_artwork_categories_slug UNIQUE (slug)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artworks (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artist_id uuid NOT NULL,
        title varchar(220) NOT NULL,
        description text,
        story text,
        price_amount integer NOT NULL,
        price_currency varchar(3) NOT NULL,
        status artwork_status NOT NULL DEFAULT 'draft',
        origin_country varchar(100),
        origin_region varchar(100),
        culture varchar(160),
        materials varchar(240),
        year_created integer,
        is_original boolean NOT NULL DEFAULT true,
        visibility artwork_visibility NOT NULL DEFAULT 'private',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz,
        CONSTRAINT fk_artworks_artist_id FOREIGN KEY (artist_id) REFERENCES artist_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT chk_artworks_price_amount_positive CHECK (price_amount > 0),
        CONSTRAINT chk_artworks_price_currency_uppercase CHECK (price_currency = upper(price_currency) AND length(price_currency) = 3),
        CONSTRAINT chk_artworks_year_created CHECK (year_created IS NULL OR year_created BETWEEN 1 AND 3000)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_media (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        cloudinary_public_id varchar(255) NOT NULL,
        secure_url text NOT NULL,
        thumbnail_url text,
        format varchar(32) NOT NULL,
        width integer NOT NULL,
        height integer NOT NULL,
        resource_type varchar(32) NOT NULL,
        position integer NOT NULL DEFAULT 0,
        is_primary boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_media_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT uq_artwork_media_artwork_id_position UNIQUE (artwork_id, position),
        CONSTRAINT chk_artwork_media_dimensions_positive CHECK (width > 0 AND height > 0),
        CONSTRAINT chk_artwork_media_position_non_negative CHECK (position >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artwork_category_map (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        category_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artwork_category_map_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_artwork_category_map_category_id FOREIGN KEY (category_id) REFERENCES artwork_categories(id) ON DELETE RESTRICT,
        CONSTRAINT uq_artwork_category_map_artwork_id_category_id UNIQUE (artwork_id, category_id)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE orders (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        buyer_id uuid NOT NULL,
        order_number varchar(40) NOT NULL,
        status order_status NOT NULL DEFAULT 'pending',
        subtotal_amount integer NOT NULL,
        platform_fee_amount integer NOT NULL,
        total_amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        payment_status payment_status NOT NULL DEFAULT 'unpaid',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_orders_order_number UNIQUE (order_number),
        CONSTRAINT fk_orders_buyer_id FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_orders_amounts_non_negative CHECK (subtotal_amount >= 0 AND platform_fee_amount >= 0 AND total_amount >= 0),
        CONSTRAINT chk_orders_total_amount CHECK (total_amount = subtotal_amount + platform_fee_amount),
        CONSTRAINT chk_orders_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE order_items (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id uuid NOT NULL,
        artwork_id uuid NOT NULL,
        artist_id uuid NOT NULL,
        unit_price_amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_order_items_order_id FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
        CONSTRAINT fk_order_items_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE RESTRICT,
        CONSTRAINT fk_order_items_artist_id FOREIGN KEY (artist_id) REFERENCES artist_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT uq_order_items_artwork_id UNIQUE (artwork_id),
        CONSTRAINT chk_order_items_unit_price_amount_positive CHECK (unit_price_amount > 0),
        CONSTRAINT chk_order_items_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE admin_reviews (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        reviewable_type reviewable_type NOT NULL,
        reviewable_id uuid NOT NULL,
        reviewed_by uuid NOT NULL,
        status review_status NOT NULL DEFAULT 'pending',
        reason text,
        notes jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_admin_reviews_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE RESTRICT
      )
    `);

    await queryRunner.query(`
      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        actor_id uuid,
        action varchar(120) NOT NULL,
        entity_type varchar(80) NOT NULL,
        entity_id uuid NOT NULL,
        metadata jsonb,
        request_id varchar(120),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_audit_logs_actor_id FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_users_role ON users(role)`);
    await queryRunner.query(`CREATE INDEX idx_users_status ON users(status)`);
    await queryRunner.query(`CREATE INDEX idx_users_created_at ON users(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_artist_profiles_verification_status ON artist_profiles(verification_status)`);
    await queryRunner.query(`CREATE INDEX idx_artist_profiles_country ON artist_profiles(country)`);
    await queryRunner.query(`CREATE INDEX idx_artist_profiles_region ON artist_profiles(region)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_categories_is_active ON artwork_categories(is_active)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_artist_id ON artworks(artist_id)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_status ON artworks(status)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_visibility ON artworks(visibility)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_price_amount ON artworks(price_amount)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_price_currency ON artworks(price_currency)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_origin_country ON artworks(origin_country)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_origin_region ON artworks(origin_region)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_culture ON artworks(culture)`);
    await queryRunner.query(`CREATE INDEX idx_artworks_created_at ON artworks(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_media_artwork_id ON artwork_media(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_media_cloudinary_public_id ON artwork_media(cloudinary_public_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_media_is_primary ON artwork_media(is_primary)`);
    await queryRunner.query(`CREATE UNIQUE INDEX uq_artwork_media_primary_per_artwork ON artwork_media(artwork_id) WHERE is_primary`);
    await queryRunner.query(`CREATE INDEX idx_artwork_category_map_artwork_id ON artwork_category_map(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_artwork_category_map_category_id ON artwork_category_map(category_id)`);
    await queryRunner.query(`CREATE INDEX idx_orders_buyer_id ON orders(buyer_id)`);
    await queryRunner.query(`CREATE INDEX idx_orders_status ON orders(status)`);
    await queryRunner.query(`CREATE INDEX idx_orders_payment_status ON orders(payment_status)`);
    await queryRunner.query(`CREATE INDEX idx_orders_created_at ON orders(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_order_items_order_id ON order_items(order_id)`);
    await queryRunner.query(`CREATE INDEX idx_order_items_artwork_id ON order_items(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_order_items_artist_id ON order_items(artist_id)`);
    await queryRunner.query(`CREATE INDEX idx_admin_reviews_reviewable ON admin_reviews(reviewable_type, reviewable_id)`);
    await queryRunner.query(`CREATE INDEX idx_admin_reviews_reviewed_by ON admin_reviews(reviewed_by)`);
    await queryRunner.query(`CREATE INDEX idx_admin_reviews_status ON admin_reviews(status)`);
    await queryRunner.query(`CREATE INDEX idx_admin_reviews_created_at ON admin_reviews(created_at)`);
    await queryRunner.query(`CREATE INDEX idx_audit_logs_actor_id ON audit_logs(actor_id)`);
    await queryRunner.query(`CREATE INDEX idx_audit_logs_action ON audit_logs(action)`);
    await queryRunner.query(`CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id)`);
    await queryRunner.query(`CREATE INDEX idx_audit_logs_request_id ON audit_logs(request_id)`);
    await queryRunner.query(`CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at)`);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION assert_reviewable_artwork_has_media()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $$
      DECLARE
        target_artwork_id uuid;
        target_status artwork_status;
      BEGIN
        IF TG_TABLE_NAME = 'artwork_media' THEN
          target_artwork_id := COALESCE(OLD.artwork_id, NEW.artwork_id);
          SELECT status INTO target_status FROM artworks WHERE id = target_artwork_id;
        ELSE
          target_artwork_id := NEW.id;
          target_status := NEW.status;
        END IF;

        IF target_status IN ('approved', 'listed') AND NOT EXISTS (
          SELECT 1 FROM artwork_media WHERE artwork_id = target_artwork_id
        ) THEN
          RAISE EXCEPTION 'approved or listed artwork % must have at least one media record', target_artwork_id
            USING ERRCODE = '23514';
        END IF;

        RETURN COALESCE(NEW, OLD);
      END;
      $$;
    `);

    await queryRunner.query(`
      CREATE CONSTRAINT TRIGGER trg_artworks_require_media
      AFTER INSERT OR UPDATE OF status ON artworks
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW
      EXECUTE FUNCTION assert_reviewable_artwork_has_media()
    `);
    await queryRunner.query(`
      CREATE CONSTRAINT TRIGGER trg_artwork_media_preserve_required_media
      AFTER DELETE OR UPDATE OF artwork_id ON artwork_media
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW
      EXECUTE FUNCTION assert_reviewable_artwork_has_media()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_artwork_media_preserve_required_media ON artwork_media`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS trg_artworks_require_media ON artworks`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS assert_reviewable_artwork_has_media`);

    await queryRunner.query(`DROP TABLE IF EXISTS audit_logs`);
    await queryRunner.query(`DROP TABLE IF EXISTS admin_reviews`);
    await queryRunner.query(`DROP TABLE IF EXISTS order_items`);
    await queryRunner.query(`DROP TABLE IF EXISTS orders`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_category_map`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_media`);
    await queryRunner.query(`DROP TABLE IF EXISTS artworks`);
    await queryRunner.query(`DROP TABLE IF EXISTS artwork_categories`);
    await queryRunner.query(`DROP TABLE IF EXISTS artist_profiles`);
    await queryRunner.query(`DROP TABLE IF EXISTS users`);

    await queryRunner.query(`DROP TYPE IF EXISTS review_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS reviewable_type`);
    await queryRunner.query(`DROP TYPE IF EXISTS payment_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS order_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS artwork_visibility`);
    await queryRunner.query(`DROP TYPE IF EXISTS artwork_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS artist_verification_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_role`);
  }
}
