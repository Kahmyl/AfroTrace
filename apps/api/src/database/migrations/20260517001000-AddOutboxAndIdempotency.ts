import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOutboxAndIdempotency20260517001000 implements MigrationInterface {
  name = "AddOutboxAndIdempotency20260517001000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE outbox_events (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        name varchar(120) NOT NULL,
        payload jsonb NOT NULL,
        actor_id uuid,
        request_id varchar(120),
        correlation_id varchar(120),
        status varchar(32) NOT NULL DEFAULT 'pending',
        attempts integer NOT NULL DEFAULT 0,
        last_error text,
        available_at timestamptz NOT NULL DEFAULT now(),
        locked_at timestamptz,
        published_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_outbox_events_status_created_at ON outbox_events(status, created_at)`);
    await queryRunner.query(`CREATE INDEX idx_outbox_events_name ON outbox_events(name)`);
    await queryRunner.query(`CREATE INDEX idx_outbox_events_request_id ON outbox_events(request_id)`);

    await queryRunner.query(`
      CREATE TABLE idempotency_records (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        scope varchar(80) NOT NULL,
        key varchar(160) NOT NULL,
        actor_id uuid,
        request_hash varchar(128) NOT NULL,
        status varchar(32) NOT NULL DEFAULT 'processing',
        response_body jsonb,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT uq_idempotency_records_scope_key_actor UNIQUE (scope, key, actor_id)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_idempotency_records_scope_key ON idempotency_records(scope, key)`);
    await queryRunner.query(`CREATE INDEX idx_idempotency_records_expires_at ON idempotency_records(expires_at)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS idempotency_records`);
    await queryRunner.query(`DROP TABLE IF EXISTS outbox_events`);
  }
}
