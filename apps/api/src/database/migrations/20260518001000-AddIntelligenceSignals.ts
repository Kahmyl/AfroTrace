import { MigrationInterface, QueryRunner } from "typeorm";

export class AddIntelligenceSignals20260518001000 implements MigrationInterface {
  name = "AddIntelligenceSignals20260518001000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE intelligence_runs (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        run_type text NOT NULL,
        status text NOT NULL DEFAULT 'queued',
        algorithm text NOT NULL,
        source_window_start timestamptz NOT NULL,
        source_window_end timestamptz NOT NULL,
        metadata jsonb NOT NULL DEFAULT '{}',
        last_error text,
        started_at timestamptz,
        completed_at timestamptz,
        failed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_intelligence_runs_status CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
        CONSTRAINT chk_intelligence_runs_window CHECK (source_window_start < source_window_end)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE pricing_suggestions (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artwork_id uuid NOT NULL,
        suggested_min_amount integer NOT NULL,
        suggested_max_amount integer NOT NULL,
        currency varchar(3) NOT NULL,
        confidence text NOT NULL,
        reason_codes jsonb NOT NULL DEFAULT '[]',
        comparable_listings jsonb NOT NULL DEFAULT '[]',
        comparable_sales jsonb NOT NULL DEFAULT '[]',
        algorithm text NOT NULL,
        source_window_start timestamptz NOT NULL,
        source_window_end timestamptz NOT NULL,
        generated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_pricing_suggestions_artwork_id FOREIGN KEY (artwork_id) REFERENCES artworks(id) ON DELETE CASCADE,
        CONSTRAINT chk_pricing_suggestions_amounts CHECK (suggested_min_amount > 0 AND suggested_max_amount >= suggested_min_amount),
        CONSTRAINT chk_pricing_suggestions_confidence CHECK (confidence IN ('low', 'medium', 'high')),
        CONSTRAINT chk_pricing_suggestions_currency CHECK (currency = upper(currency) AND length(currency) = 3),
        CONSTRAINT uq_pricing_suggestions_artwork_algorithm_window UNIQUE (artwork_id, algorithm, source_window_start, source_window_end)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE category_demand_snapshots (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        category_id uuid,
        category_name text,
        demand_level text NOT NULL,
        trend_direction text NOT NULL,
        search_count integer NOT NULL DEFAULT 0,
        listing_count integer NOT NULL DEFAULT 0,
        sold_count integer NOT NULL DEFAULT 0,
        score numeric(10, 4) NOT NULL DEFAULT 0,
        algorithm text NOT NULL,
        source_window_start timestamptz NOT NULL,
        source_window_end timestamptz NOT NULL,
        generated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_category_demand_snapshots_category_id FOREIGN KEY (category_id) REFERENCES artwork_categories(id) ON DELETE SET NULL,
        CONSTRAINT chk_category_demand_snapshots_demand CHECK (demand_level IN ('low', 'medium', 'high')),
        CONSTRAINT chk_category_demand_snapshots_trend CHECK (trend_direction IN ('down', 'flat', 'up')),
        CONSTRAINT uq_category_demand_snapshots_category_algorithm_window UNIQUE (category_id, category_name, algorithm, source_window_start, source_window_end)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE artist_performance_snapshots (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        artist_id uuid NOT NULL,
        listed_count integer NOT NULL DEFAULT 0,
        sold_count integer NOT NULL DEFAULT 0,
        sell_through_rate numeric(8, 4) NOT NULL DEFAULT 0,
        average_sale_amount integer NOT NULL DEFAULT 0,
        resale_count integer NOT NULL DEFAULT 0,
        royalty_amount integer NOT NULL DEFAULT 0,
        currency varchar(3) NOT NULL DEFAULT 'USD',
        demand_level text NOT NULL,
        top_categories jsonb NOT NULL DEFAULT '[]',
        algorithm text NOT NULL,
        source_window_start timestamptz NOT NULL,
        source_window_end timestamptz NOT NULL,
        generated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_artist_performance_snapshots_artist_id FOREIGN KEY (artist_id) REFERENCES artist_profiles(id) ON DELETE CASCADE,
        CONSTRAINT chk_artist_performance_snapshots_demand CHECK (demand_level IN ('low', 'medium', 'high')),
        CONSTRAINT chk_artist_performance_snapshots_currency CHECK (currency = upper(currency) AND length(currency) = 3),
        CONSTRAINT uq_artist_performance_snapshots_artist_algorithm_window UNIQUE (artist_id, algorithm, source_window_start, source_window_end)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE buyer_behavior_summaries (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        segment_key text NOT NULL,
        category_id uuid,
        category_name text,
        search_count integer NOT NULL DEFAULT 0,
        order_count integer NOT NULL DEFAULT 0,
        conversion_rate numeric(8, 4) NOT NULL DEFAULT 0,
        demand_level text NOT NULL,
        algorithm text NOT NULL,
        source_window_start timestamptz NOT NULL,
        source_window_end timestamptz NOT NULL,
        generated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_buyer_behavior_summaries_category_id FOREIGN KEY (category_id) REFERENCES artwork_categories(id) ON DELETE SET NULL,
        CONSTRAINT chk_buyer_behavior_summaries_demand CHECK (demand_level IN ('low', 'medium', 'high')),
        CONSTRAINT uq_buyer_behavior_summaries_segment_category_algorithm_window UNIQUE (segment_key, category_id, category_name, algorithm, source_window_start, source_window_end)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE marketplace_anomaly_signals (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        signal_type text NOT NULL,
        subject_type text NOT NULL,
        subject_id uuid,
        severity text NOT NULL,
        status text NOT NULL DEFAULT 'open',
        score numeric(10, 4) NOT NULL DEFAULT 0,
        reason_codes jsonb NOT NULL DEFAULT '[]',
        evidence jsonb NOT NULL DEFAULT '{}',
        algorithm text NOT NULL,
        detected_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT chk_marketplace_anomaly_signals_severity CHECK (severity IN ('low', 'medium', 'high')),
        CONSTRAINT chk_marketplace_anomaly_signals_status CHECK (status IN ('open', 'reviewing', 'dismissed', 'resolved')),
        CONSTRAINT uq_marketplace_anomaly_signal UNIQUE (signal_type, subject_type, subject_id, algorithm)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_intelligence_runs_status ON intelligence_runs(status)`);
    await queryRunner.query(`CREATE INDEX idx_intelligence_runs_type_created ON intelligence_runs(run_type, created_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_pricing_suggestions_artwork_generated ON pricing_suggestions(artwork_id, generated_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_category_demand_snapshots_score ON category_demand_snapshots(score DESC, generated_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_artist_performance_snapshots_artist_generated ON artist_performance_snapshots(artist_id, generated_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_buyer_behavior_summaries_segment_generated ON buyer_behavior_summaries(segment_key, generated_at DESC)`);
    await queryRunner.query(`CREATE INDEX idx_marketplace_anomaly_signals_status_severity ON marketplace_anomaly_signals(status, severity, detected_at DESC)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS marketplace_anomaly_signals`);
    await queryRunner.query(`DROP TABLE IF EXISTS buyer_behavior_summaries`);
    await queryRunner.query(`DROP TABLE IF EXISTS artist_performance_snapshots`);
    await queryRunner.query(`DROP TABLE IF EXISTS category_demand_snapshots`);
    await queryRunner.query(`DROP TABLE IF EXISTS pricing_suggestions`);
    await queryRunner.query(`DROP TABLE IF EXISTS intelligence_runs`);
  }
}
