import { MigrationInterface, QueryRunner } from "typeorm";

export class AddStripePaymentInfrastructure20260531002000 implements MigrationInterface {
  name = "AddStripePaymentInfrastructure20260531002000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_payment_intent_id varchar(160)`);
    await queryRunner.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_charge_id varchar(160)`);
    await queryRunner.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_status varchar(80)`);
    await queryRunner.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS failure_reason text`);
    await queryRunner.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS receipt_url text`);
    await queryRunner.query(`ALTER TABLE payments ADD COLUMN IF NOT EXISTS provider_metadata jsonb NOT NULL DEFAULT '{}'::jsonb`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_intent_id ON payments(provider_payment_intent_id) WHERE provider_payment_intent_id IS NOT NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payments_provider_charge_id ON payments(provider_charge_id) WHERE provider_charge_id IS NOT NULL`);

    await queryRunner.query(`ALTER TABLE payouts ADD COLUMN IF NOT EXISTS available_at timestamptz`);
    await queryRunner.query(`ALTER TABLE payouts ADD COLUMN IF NOT EXISTS provider_transfer_id varchar(160)`);
    await queryRunner.query(`ALTER TABLE payouts ADD COLUMN IF NOT EXISTS provider_status varchar(80)`);
    await queryRunner.query(`ALTER TABLE payouts ADD COLUMN IF NOT EXISTS provider_metadata jsonb NOT NULL DEFAULT '{}'::jsonb`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payouts_available_status ON payouts(status, available_at)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payouts_provider_transfer_id ON payouts(provider_transfer_id) WHERE provider_transfer_id IS NOT NULL`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payment_attempts (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
        payment_id uuid REFERENCES payments(id) ON DELETE SET NULL,
        buyer_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        provider text NOT NULL,
        status text NOT NULL DEFAULT 'created',
        idempotency_key varchar(160),
        provider_reference varchar(160),
        failure_reason text,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payment_attempts_order_id ON payment_attempts(order_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payment_attempts_payment_id ON payment_attempts(payment_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payment_attempts_idempotency ON payment_attempts(idempotency_key) WHERE idempotency_key IS NOT NULL`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS stripe_webhook_events (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        event_id varchar(160) NOT NULL,
        event_type varchar(120) NOT NULL,
        status text NOT NULL DEFAULT 'received',
        payload_hash varchar(128) NOT NULL,
        attempts integer NOT NULL DEFAULT 0,
        last_error text,
        signature_valid boolean NOT NULL DEFAULT true,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_stripe_webhook_events_event_id ON stripe_webhook_events(event_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_type_status ON stripe_webhook_events(event_type, status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_created_at ON stripe_webhook_events(created_at)`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payment_reconciliations (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        payment_id uuid REFERENCES payments(id) ON DELETE SET NULL,
        provider_reference varchar(160),
        mismatch_type varchar(120) NOT NULL,
        status text NOT NULL DEFAULT 'open',
        details jsonb NOT NULL DEFAULT '{}'::jsonb,
        repair_action text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payment_reconciliations_status ON payment_reconciliations(status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payment_reconciliations_payment_id ON payment_reconciliations(payment_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payment_reconciliations_created_at ON payment_reconciliations(created_at)`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS refunds (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
        order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
        requested_by uuid REFERENCES users(id) ON DELETE SET NULL,
        amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        status text NOT NULL DEFAULT 'requested',
        provider_refund_id varchar(160),
        reason text,
        failure_reason text,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_refunds_amount_positive CHECK (amount > 0),
        CONSTRAINT chk_refunds_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_refunds_payment_id ON refunds(payment_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_refunds_status ON refunds(status)`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_refunds_provider_refund_id ON refunds(provider_refund_id) WHERE provider_refund_id IS NOT NULL`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS disputes (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        payment_id uuid REFERENCES payments(id) ON DELETE SET NULL,
        order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
        provider_dispute_id varchar(160) NOT NULL,
        provider_charge_id varchar(160),
        amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        status text NOT NULL,
        provider_status varchar(80),
        reason varchar(120),
        evidence_due_at timestamptz,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_disputes_amount_non_negative CHECK (amount >= 0),
        CONSTRAINT chk_disputes_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_disputes_provider_dispute_id ON disputes(provider_dispute_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_disputes_payment_id ON disputes(payment_id)`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payout_accounts (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        provider text NOT NULL,
        provider_account_id varchar(160) NOT NULL,
        status text NOT NULL DEFAULT 'created',
        charges_enabled boolean NOT NULL DEFAULT false,
        payouts_enabled boolean NOT NULL DEFAULT false,
        details_submitted boolean NOT NULL DEFAULT false,
        requirements_due jsonb NOT NULL DEFAULT '[]'::jsonb,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_payout_accounts_user_provider ON payout_accounts(user_id, provider)`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_payout_accounts_provider_account_id ON payout_accounts(provider_account_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payout_accounts_status ON payout_accounts(status)`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS payout_transfers (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        payout_id uuid NOT NULL REFERENCES payouts(id) ON DELETE RESTRICT,
        payment_id uuid REFERENCES payments(id) ON DELETE SET NULL,
        payout_account_id uuid REFERENCES payout_accounts(id) ON DELETE SET NULL,
        provider text NOT NULL,
        provider_transfer_id varchar(160),
        status text NOT NULL DEFAULT 'pending',
        amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        reversal_status varchar(80),
        failure_reason text,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_payout_transfers_amount_non_negative CHECK (amount >= 0),
        CONSTRAINT chk_payout_transfers_currency_uppercase CHECK (currency = upper(currency) AND length(currency) = 3)
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payout_transfers_payout_id ON payout_transfers(payout_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payout_transfers_payment_id ON payout_transfers(payment_id)`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_payout_transfers_provider_transfer_id ON payout_transfers(provider_transfer_id) WHERE provider_transfer_id IS NOT NULL`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_payout_transfers_status ON payout_transfers(status)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS payout_transfers`);
    await queryRunner.query(`DROP TABLE IF EXISTS payout_accounts`);
    await queryRunner.query(`DROP TABLE IF EXISTS disputes`);
    await queryRunner.query(`DROP TABLE IF EXISTS refunds`);
    await queryRunner.query(`DROP TABLE IF EXISTS payment_reconciliations`);
    await queryRunner.query(`DROP TABLE IF EXISTS stripe_webhook_events`);
    await queryRunner.query(`DROP TABLE IF EXISTS payment_attempts`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_payouts_provider_transfer_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_payouts_available_status`);
    await queryRunner.query(`ALTER TABLE payouts DROP COLUMN IF EXISTS provider_metadata`);
    await queryRunner.query(`ALTER TABLE payouts DROP COLUMN IF EXISTS provider_status`);
    await queryRunner.query(`ALTER TABLE payouts DROP COLUMN IF EXISTS provider_transfer_id`);
    await queryRunner.query(`ALTER TABLE payouts DROP COLUMN IF EXISTS available_at`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_payments_provider_charge_id`);
    await queryRunner.query(`DROP INDEX IF EXISTS idx_payments_provider_intent_id`);
    await queryRunner.query(`ALTER TABLE payments DROP COLUMN IF EXISTS provider_metadata`);
    await queryRunner.query(`ALTER TABLE payments DROP COLUMN IF EXISTS receipt_url`);
    await queryRunner.query(`ALTER TABLE payments DROP COLUMN IF EXISTS failure_reason`);
    await queryRunner.query(`ALTER TABLE payments DROP COLUMN IF EXISTS provider_status`);
    await queryRunner.query(`ALTER TABLE payments DROP COLUMN IF EXISTS provider_charge_id`);
    await queryRunner.query(`ALTER TABLE payments DROP COLUMN IF EXISTS provider_payment_intent_id`);
  }
}
