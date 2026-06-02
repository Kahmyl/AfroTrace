import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Pool } from "pg";

const algorithm = "marketplace_intelligence_rule_v1";

type IntelligenceJobData = {
  reason?: string;
  requestId?: string;
  correlationId?: string;
};

@Injectable()
export class IntelligenceWorkerService implements OnModuleDestroy {
  private readonly logger = new Logger(IntelligenceWorkerService.name);
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    this.pool = new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") });
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  async refresh(runType: string, data: IntelligenceJobData = {}): Promise<void> {
    const { start, end } = this.sourceWindow();
    const runId = await this.createRun(runType, start, end, data);

    try {
      await this.refreshPricing(start, end);
      await this.refreshDemand(start, end);
      await this.refreshArtistPerformance(start, end);
      await this.refreshBuyerBehavior(start, end);
      await this.refreshAnomalies(start, end);
      await this.pool.query(`UPDATE intelligence_runs SET status = 'completed', completed_at = now(), metadata = metadata || $2::jsonb WHERE id = $1`, [runId, JSON.stringify({ refreshed: true })]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error({ message: "intelligence refresh failed", runId, error: message });
      await this.pool.query(`UPDATE intelligence_runs SET status = 'failed', failed_at = now(), last_error = $2 WHERE id = $1`, [runId, message]);
      throw error;
    }
  }

  private async createRun(runType: string, start: Date, end: Date, data: IntelligenceJobData): Promise<string> {
    const result = await this.pool.query<{ id: string }>(
      `
        INSERT INTO intelligence_runs (run_type, status, algorithm, source_window_start, source_window_end, metadata, started_at)
        VALUES ($1, 'processing', $2, $3, $4, $5::jsonb, now())
        RETURNING id
      `,
      [runType, algorithm, start, end, JSON.stringify(data)],
    );
    return result.rows[0].id;
  }

  private async refreshPricing(start: Date, end: Date): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO pricing_suggestions (
          artwork_id, suggested_min_amount, suggested_max_amount, currency, confidence, reason_codes,
          comparable_listings, comparable_sales, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT artwork.id,
               GREATEST(1, ROUND(artwork.price_amount * 0.90))::integer,
               GREATEST(1, ROUND(artwork.price_amount * 1.10))::integer,
               artwork.price_currency,
               CASE WHEN COUNT(order_item.id) FILTER (WHERE orders.status = 'completed') > 0 THEN 'medium' ELSE 'low' END,
               jsonb_build_array(CASE WHEN COUNT(order_item.id) FILTER (WHERE orders.status = 'completed') > 0 THEN 'recent_sales' ELSE 'current_price_fallback' END),
               '[]'::jsonb,
               COALESCE(jsonb_agg(DISTINCT jsonb_build_object('artworkId', artwork.id, 'title', artwork.title, 'priceAmount', order_item.unit_price_amount, 'currency', order_item.currency, 'soldAt', orders.created_at)) FILTER (WHERE order_item.id IS NOT NULL AND orders.status = 'completed'), '[]'::jsonb),
               $3,
               $1,
               $2,
               now()
        FROM artworks artwork
        LEFT JOIN order_items order_item ON order_item.artwork_id = artwork.id
        LEFT JOIN orders ON orders.id = order_item.order_id AND orders.created_at >= $1 AND orders.created_at < $2
        WHERE artwork.deleted_at IS NULL AND artwork.status IN ('listed', 'approved', 'sold')
        GROUP BY artwork.id
        ON CONFLICT (artwork_id, algorithm, source_window_start, source_window_end)
        DO UPDATE SET suggested_min_amount = EXCLUDED.suggested_min_amount,
                      suggested_max_amount = EXCLUDED.suggested_max_amount,
                      confidence = EXCLUDED.confidence,
                      reason_codes = EXCLUDED.reason_codes,
                      comparable_sales = EXCLUDED.comparable_sales,
                      generated_at = now()
      `,
      [start, end, algorithm],
    );
  }

  private async refreshDemand(start: Date, end: Date): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO category_demand_snapshots (
          category_id, category_name, demand_level, trend_direction, search_count, listing_count, sold_count, score, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT category.id,
               category.name,
               CASE WHEN COUNT(search.id) + COUNT(order_item.id) * 4 >= 12 THEN 'high' WHEN COUNT(search.id) + COUNT(order_item.id) * 4 >= 4 THEN 'medium' ELSE 'low' END,
               CASE WHEN COUNT(search.id) > 0 OR COUNT(order_item.id) > 0 THEN 'up' ELSE 'flat' END,
               COUNT(DISTINCT search.id)::integer,
               COUNT(DISTINCT listed_artwork.id)::integer,
               COUNT(DISTINCT order_item.id)::integer,
               (COUNT(DISTINCT search.id) + COUNT(DISTINCT order_item.id) * 4 + COUNT(DISTINCT listed_artwork.id) * 0.5)::numeric(10, 4),
               $3,
               $1,
               $2,
               now()
        FROM artwork_categories category
        LEFT JOIN search_queries search ON search.created_at >= $1 AND search.created_at < $2 AND lower(COALESCE(search.query, '')) LIKE '%' || lower(category.name) || '%'
        LEFT JOIN artwork_category_map map ON map.category_id = category.id
        LEFT JOIN artworks listed_artwork ON listed_artwork.id = map.artwork_id AND listed_artwork.status = 'listed' AND listed_artwork.deleted_at IS NULL
        LEFT JOIN order_items order_item ON order_item.artwork_id = map.artwork_id
        LEFT JOIN orders ON orders.id = order_item.order_id AND orders.status = 'completed' AND orders.created_at >= $1 AND orders.created_at < $2
        GROUP BY category.id
        ON CONFLICT (category_id, category_name, algorithm, source_window_start, source_window_end)
        DO UPDATE SET demand_level = EXCLUDED.demand_level,
                      trend_direction = EXCLUDED.trend_direction,
                      search_count = EXCLUDED.search_count,
                      listing_count = EXCLUDED.listing_count,
                      sold_count = EXCLUDED.sold_count,
                      score = EXCLUDED.score,
                      generated_at = now()
      `,
      [start, end, algorithm],
    );
  }

  private async refreshArtistPerformance(start: Date, end: Date): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO artist_performance_snapshots (
          artist_id, listed_count, sold_count, sell_through_rate, average_sale_amount, resale_count,
          royalty_amount, currency, demand_level, top_categories, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT artist.id,
               COUNT(DISTINCT artwork.id) FILTER (WHERE artwork.status = 'listed')::integer,
               COUNT(DISTINCT artwork.id) FILTER (WHERE artwork.status = 'sold')::integer,
               CASE WHEN COUNT(DISTINCT artwork.id) = 0 THEN 0 ELSE (COUNT(DISTINCT artwork.id) FILTER (WHERE artwork.status = 'sold'))::numeric / COUNT(DISTINCT artwork.id)::numeric END,
               COALESCE(avg(order_item.unit_price_amount) FILTER (WHERE orders.status = 'completed'), 0)::integer,
               COUNT(order_item.id) FILTER (WHERE order_item.listing_type = 'resale' AND orders.status = 'completed')::integer,
               COALESCE(sum(royalty.royalty_amount), 0)::integer,
               COALESCE(max(order_item.currency), 'USD'),
               CASE WHEN COUNT(order_item.id) FILTER (WHERE orders.status = 'completed') >= 3 THEN 'high' WHEN COUNT(order_item.id) FILTER (WHERE orders.status = 'completed') > 0 THEN 'medium' ELSE 'low' END,
               COALESCE(jsonb_agg(DISTINCT category.name) FILTER (WHERE category.name IS NOT NULL), '[]'::jsonb),
               $3,
               $1,
               $2,
               now()
        FROM artist_profiles artist
        LEFT JOIN artworks artwork ON artwork.artist_id = artist.id AND artwork.deleted_at IS NULL
        LEFT JOIN artwork_category_map map ON map.artwork_id = artwork.id
        LEFT JOIN artwork_categories category ON category.id = map.category_id
        LEFT JOIN order_items order_item ON order_item.artwork_id = artwork.id
        LEFT JOIN orders ON orders.id = order_item.order_id AND orders.created_at >= $1 AND orders.created_at < $2
        LEFT JOIN royalty_events royalty ON royalty.order_item_id = order_item.id
        GROUP BY artist.id
        ON CONFLICT (artist_id, algorithm, source_window_start, source_window_end)
        DO UPDATE SET listed_count = EXCLUDED.listed_count,
                      sold_count = EXCLUDED.sold_count,
                      sell_through_rate = EXCLUDED.sell_through_rate,
                      average_sale_amount = EXCLUDED.average_sale_amount,
                      resale_count = EXCLUDED.resale_count,
                      royalty_amount = EXCLUDED.royalty_amount,
                      currency = EXCLUDED.currency,
                      demand_level = EXCLUDED.demand_level,
                      top_categories = EXCLUDED.top_categories,
                      generated_at = now()
      `,
      [start, end, algorithm],
    );
  }

  private async refreshBuyerBehavior(start: Date, end: Date): Promise<void> {
    await this.pool.query(
      `
        WITH totals AS (SELECT COUNT(*)::integer AS search_count FROM search_queries WHERE created_at >= $1 AND created_at < $2),
             orders_total AS (SELECT COUNT(*)::integer AS order_count FROM orders WHERE created_at >= $1 AND created_at < $2)
        INSERT INTO buyer_behavior_summaries (segment_key, category_id, category_name, search_count, order_count, conversion_rate, demand_level, algorithm, source_window_start, source_window_end, generated_at)
        SELECT 'all_buyers', NULL, NULL, totals.search_count, orders_total.order_count,
               CASE WHEN totals.search_count = 0 THEN 0 ELSE orders_total.order_count::numeric / totals.search_count::numeric END,
               CASE WHEN orders_total.order_count > 0 THEN 'medium' ELSE 'low' END,
               $3, $1, $2, now()
        FROM totals, orders_total
        ON CONFLICT (segment_key, category_id, category_name, algorithm, source_window_start, source_window_end)
        DO UPDATE SET search_count = EXCLUDED.search_count,
                      order_count = EXCLUDED.order_count,
                      conversion_rate = EXCLUDED.conversion_rate,
                      demand_level = EXCLUDED.demand_level,
                      generated_at = now()
      `,
      [start, end, algorithm],
    );
  }

  private async refreshAnomalies(start: Date, end: Date): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO marketplace_anomaly_signals (signal_type, subject_type, subject_id, severity, status, score, reason_codes, evidence, algorithm, detected_at)
        SELECT 'price_outlier', 'artwork', artwork.id, 'medium', 'open',
               artwork.price_amount::numeric / GREATEST(suggestion.suggested_max_amount, 1)::numeric,
               jsonb_build_array('listing_price_far_above_suggestion'),
               jsonb_build_object('priceAmount', artwork.price_amount, 'suggestedMaxAmount', suggestion.suggested_max_amount, 'currency', artwork.price_currency),
               $3, now()
        FROM artworks artwork
        JOIN pricing_suggestions suggestion ON suggestion.artwork_id = artwork.id AND suggestion.algorithm = $3 AND suggestion.source_window_start = $1 AND suggestion.source_window_end = $2
        WHERE artwork.status = 'listed' AND artwork.price_amount > suggestion.suggested_max_amount * 1.75
        ON CONFLICT (signal_type, subject_type, subject_id, algorithm)
        DO UPDATE SET status = 'open', score = EXCLUDED.score, reason_codes = EXCLUDED.reason_codes, evidence = EXCLUDED.evidence, detected_at = now()
      `,
      [start, end, algorithm],
    );
  }

  private sourceWindow(): { start: Date; end: Date } {
    const end = new Date();
    end.setUTCHours(24, 0, 0, 0);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 30);
    return { start, end };
  }
}
