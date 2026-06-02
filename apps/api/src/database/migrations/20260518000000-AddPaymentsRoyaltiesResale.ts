import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPaymentsRoyaltiesResale20260518000000 implements MigrationInterface {
  name = "AddPaymentsRoyaltiesResale20260518000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE orders ADD COLUMN settlement_status text NOT NULL DEFAULT 'pending'`);
    await queryRunner.query(`ALTER TABLE orders ADD COLUMN transfer_status text NOT NULL DEFAULT 'not_required'`);

    await queryRunner.query(`
      CREATE TABLE sale_listings (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        seller_user_id uuid NOT NULL,
        type text NOT NULL,
        status text NOT NULL DEFAULT 'active',
        price_amount integer NOT NULL,
        price_currency varchar(3) NOT NULL,
        seller_wallet_address varchar(128),
        royalty_bps integer NOT NULL DEFAULT 0,
        expires_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_sale_listings_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE RESTRICT,
        CONSTRAINT fk_sale_listings_seller_user_id FOREIGN KEY (seller_user_id) REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_sale_listings_type CHECK (type IN ('primary', 'resale')),
        CONSTRAINT chk_sale_listings_status CHECK (status IN ('active', 'reserved', 'sold', 'cancelled')),
        CONSTRAINT chk_sale_listings_price_amount_positive CHECK (price_amount > 0),
        CONSTRAINT chk_sale_listings_price_currency_uppercase CHECK (price_currency = upper(price_currency) AND length(price_currency) = 3),
        CONSTRAINT chk_sale_listings_royalty_bps CHECK (royalty_bps BETWEEN 0 AND 1000)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_sale_listings_artwork_id ON sale_listings(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_sale_listings_seller_user_id ON sale_listings(seller_user_id)`);
    await queryRunner.query(`CREATE INDEX idx_sale_listings_status ON sale_listings(status)`);
    await queryRunner.query(`CREATE INDEX idx_sale_listings_type ON sale_listings(type)`);
    await queryRunner.query(`CREATE UNIQUE INDEX uq_sale_listings_one_active_per_artwork ON sale_listings(artwork_id) WHERE status IN ('active', 'reserved')`);

    await queryRunner.query(`ALTER TABLE order_items DROP CONSTRAINT IF EXISTS uq_order_items_artwork_id`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN listing_id uuid`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN seller_user_id uuid`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN listing_type text NOT NULL DEFAULT 'primary'`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN platform_fee_amount integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN royalty_bps integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN royalty_amount integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE order_items ADD COLUMN seller_payout_amount integer NOT NULL DEFAULT 0`);
    await queryRunner.query(`ALTER TABLE order_items ADD CONSTRAINT fk_order_items_listing_id FOREIGN KEY (listing_id) REFERENCES sale_listings(id) ON DELETE SET NULL`);
    await queryRunner.query(`ALTER TABLE order_items ADD CONSTRAINT fk_order_items_seller_user_id FOREIGN KEY (seller_user_id) REFERENCES users(id) ON DELETE SET NULL`);
    await queryRunner.query(`CREATE INDEX idx_order_items_listing_id ON order_items(listing_id)`);

    await queryRunner.query(`
      CREATE TABLE payments (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id uuid NOT NULL,
        buyer_id uuid NOT NULL,
        provider text NOT NULL DEFAULT 'internal_ledger',
        status text NOT NULL DEFAULT 'created',
        amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        provider_reference varchar(120),
        paid_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_payments_order_id FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
        CONSTRAINT fk_payments_buyer_id FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_payments_amount_positive CHECK (amount > 0),
        CONSTRAINT chk_payments_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_payments_order_id ON payments(order_id)`);
    await queryRunner.query(`CREATE INDEX idx_payments_status ON payments(status)`);
    await queryRunner.query(`CREATE UNIQUE INDEX idx_payments_provider_reference ON payments(provider_reference) WHERE provider_reference IS NOT NULL`);

    await queryRunner.query(`
      CREATE TABLE ledger_entries (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        group_id uuid NOT NULL,
        order_id uuid NOT NULL,
        payment_id uuid,
        type text NOT NULL,
        account_key varchar(160) NOT NULL,
        amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        metadata jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_ledger_entries_order_id FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
        CONSTRAINT fk_ledger_entries_payment_id FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
        CONSTRAINT chk_ledger_entries_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_ledger_entries_order_id ON ledger_entries(order_id)`);
    await queryRunner.query(`CREATE INDEX idx_ledger_entries_payment_id ON ledger_entries(payment_id)`);
    await queryRunner.query(`CREATE INDEX idx_ledger_entries_group_id ON ledger_entries(group_id)`);

    await queryRunner.query(`
      CREATE TABLE payouts (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id uuid NOT NULL,
        payment_id uuid,
        recipient_user_id uuid NOT NULL,
        type text NOT NULL,
        status text NOT NULL DEFAULT 'pending',
        amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        paid_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_payouts_order_id FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
        CONSTRAINT fk_payouts_payment_id FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
        CONSTRAINT fk_payouts_recipient_user_id FOREIGN KEY (recipient_user_id) REFERENCES users(id) ON DELETE RESTRICT,
        CONSTRAINT chk_payouts_amount_non_negative CHECK (amount >= 0),
        CONSTRAINT chk_payouts_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_payouts_order_id ON payouts(order_id)`);
    await queryRunner.query(`CREATE INDEX idx_payouts_recipient_user_id ON payouts(recipient_user_id)`);
    await queryRunner.query(`CREATE INDEX idx_payouts_status ON payouts(status)`);

    await queryRunner.query(`
      CREATE TABLE royalty_events (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id uuid NOT NULL,
        order_item_id uuid NOT NULL,
        artwork_id uuid NOT NULL,
        artist_id uuid NOT NULL,
        payment_id uuid,
        payout_id uuid,
        royalty_bps integer NOT NULL,
        sale_amount integer NOT NULL,
        royalty_amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        status text NOT NULL DEFAULT 'calculated',
        blockchain_tx_hash varchar(128),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_royalty_events_order_id FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
        CONSTRAINT fk_royalty_events_order_item_id FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE RESTRICT,
        CONSTRAINT fk_royalty_events_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE RESTRICT,
        CONSTRAINT fk_royalty_events_artist_id FOREIGN KEY (artist_id) REFERENCES artist_profiles(id) ON DELETE RESTRICT,
        CONSTRAINT fk_royalty_events_payment_id FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
        CONSTRAINT fk_royalty_events_payout_id FOREIGN KEY (payout_id) REFERENCES payouts(id) ON DELETE SET NULL,
        CONSTRAINT chk_royalty_events_royalty_bps CHECK (royalty_bps BETWEEN 0 AND 1000),
        CONSTRAINT chk_royalty_events_amounts_non_negative CHECK (sale_amount >= 0 AND royalty_amount >= 0),
        CONSTRAINT chk_royalty_events_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_royalty_events_order_id ON royalty_events(order_id)`);
    await queryRunner.query(`CREATE INDEX idx_royalty_events_artwork_id ON royalty_events(artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_royalty_events_artist_id ON royalty_events(artist_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS royalty_events`);
    await queryRunner.query(`DROP TABLE IF EXISTS payouts`);
    await queryRunner.query(`DROP TABLE IF EXISTS ledger_entries`);
    await queryRunner.query(`DROP TABLE IF EXISTS payments`);
    await queryRunner.query(`ALTER TABLE order_items DROP CONSTRAINT IF EXISTS fk_order_items_seller_user_id`);
    await queryRunner.query(`ALTER TABLE order_items DROP CONSTRAINT IF EXISTS fk_order_items_listing_id`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS seller_payout_amount`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS royalty_amount`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS royalty_bps`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS platform_fee_amount`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS listing_type`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS seller_user_id`);
    await queryRunner.query(`ALTER TABLE order_items DROP COLUMN IF EXISTS listing_id`);
    await queryRunner.query(`DROP TABLE IF EXISTS sale_listings`);
    await queryRunner.query(`ALTER TABLE orders DROP COLUMN IF EXISTS transfer_status`);
    await queryRunner.query(`ALTER TABLE orders DROP COLUMN IF EXISTS settlement_status`);
  }
}
