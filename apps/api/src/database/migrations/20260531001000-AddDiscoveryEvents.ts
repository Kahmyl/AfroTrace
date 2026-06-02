import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDiscoveryEvents20260531001000 implements MigrationInterface {
  name = "AddDiscoveryEvents20260531001000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE discovery_events (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id uuid,
        session_id text NOT NULL,
        event_type text NOT NULL,
        source_surface text NOT NULL,
        query_id uuid,
        query_text text,
        source_artwork_id uuid,
        target_artwork_id uuid NOT NULL,
        rank_position integer,
        algorithm text,
        score_snapshot jsonb NOT NULL DEFAULT '{}',
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_discovery_events_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT fk_discovery_events_source_artwork_id FOREIGN KEY (source_artwork_id) REFERENCES artworks(id) ON DELETE SET NULL,
        CONSTRAINT fk_discovery_events_target_artwork_id FOREIGN KEY (target_artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT fk_discovery_events_query_id FOREIGN KEY (query_id) REFERENCES search_queries(id) ON DELETE SET NULL,
        CONSTRAINT chk_discovery_events_type CHECK (event_type IN (
          'search_impression',
          'search_click',
          'artwork_detail_view',
          'similar_artwork_impression',
          'similar_artwork_click',
          'add_to_cart',
          'checkout_started',
          'purchase_completed',
          'wishlist_added'
        )),
        CONSTRAINT chk_discovery_events_rank_position CHECK (rank_position IS NULL OR rank_position > 0)
      )
    `);
    await queryRunner.query(`CREATE INDEX idx_discovery_events_session_created ON discovery_events(session_id, created_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_discovery_events_type_created ON discovery_events(event_type, created_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_discovery_events_target ON discovery_events(target_artwork_id)`);
    await queryRunner.query(`CREATE INDEX idx_discovery_events_query ON discovery_events(query_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS discovery_events`);
  }
}
