import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type {
  ArtistPerformanceInsight,
  BuyerBehaviorSignal,
  DemandForecast,
  IntelligenceRun,
  MarketplaceAnomalySignal,
  PricingSuggestion,
  TrendingCategory,
} from "@afrotrace/shared-types";
import { DataSource, Repository } from "typeorm";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { ArtistPerformanceSnapshotEntity } from "../entities/artist-performance-snapshot.entity";
import { BuyerBehaviorSummaryEntity } from "../entities/buyer-behavior-summary.entity";
import { CategoryDemandSnapshotEntity } from "../entities/category-demand-snapshot.entity";
import { IntelligenceRunEntity } from "../entities/intelligence-run.entity";
import { MarketplaceAnomalySignalEntity } from "../entities/marketplace-anomaly-signal.entity";
import { PricingSuggestionEntity } from "../entities/pricing-suggestion.entity";

const algorithm = "marketplace_intelligence_rule_v1";

type Window = { start: Date; end: Date };

@Injectable()
export class IntelligenceService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(ArtistProfile) private readonly artistRepository: Repository<ArtistProfile>,
    @InjectRepository(Artwork) private readonly artworkRepository: Repository<Artwork>,
    @InjectRepository(PricingSuggestionEntity) private readonly pricingRepository: Repository<PricingSuggestionEntity>,
    @InjectRepository(CategoryDemandSnapshotEntity) private readonly demandRepository: Repository<CategoryDemandSnapshotEntity>,
    @InjectRepository(ArtistPerformanceSnapshotEntity) private readonly performanceRepository: Repository<ArtistPerformanceSnapshotEntity>,
    @InjectRepository(BuyerBehaviorSummaryEntity) private readonly behaviorRepository: Repository<BuyerBehaviorSummaryEntity>,
    @InjectRepository(MarketplaceAnomalySignalEntity) private readonly anomalyRepository: Repository<MarketplaceAnomalySignalEntity>,
    @InjectRepository(IntelligenceRunEntity) private readonly runRepository: Repository<IntelligenceRunEntity>,
  ) {}

  async getArtistOverview(actor: User): Promise<{ performance: ArtistPerformanceInsight | null; pricingSuggestions: PricingSuggestion[]; buyerSignals: BuyerBehaviorSignal[] }> {
    if (actor.role !== UserRole.Artist || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ARTIST_ROLE_REQUIRED", message: "Only active artists can view artist intelligence." });
    }

    const artist = await this.artistRepository.findOne({ where: { userId: actor.id } });
    if (!artist) return { performance: null, pricingSuggestions: [], buyerSignals: [] };

    const performance = await this.performanceRepository.findOne({ where: { artistId: artist.id }, order: { generatedAt: "DESC" } });
    const pricing = await this.pricingRepository
      .createQueryBuilder("suggestion")
      .innerJoin(Artwork, "artwork", "artwork.id = suggestion.artwork_id")
      .where("artwork.artist_id = :artistId", { artistId: artist.id })
      .orderBy("suggestion.generated_at", "DESC")
      .limit(12)
      .getMany();
    const behavior = await this.behaviorRepository.find({ order: { generatedAt: "DESC", searchCount: "DESC" }, take: 6 });

    return {
      performance: performance ? this.mapPerformance(performance) : null,
      pricingSuggestions: pricing.map((item) => this.mapPricing(item)),
      buyerSignals: behavior.map((item) => this.mapBehavior(item)),
    };
  }

  async getPricingSuggestion(actor: User, artworkId: string): Promise<PricingSuggestion> {
    const artwork = await this.artworkRepository.findOne({ where: { id: artworkId }, relations: { artist: true } });
    if (!artwork) throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    if (actor.role !== UserRole.Admin && artwork.artist.userId !== actor.id) {
      throw new ForbiddenException({ code: "PRICING_SUGGESTION_FORBIDDEN", message: "Only the artist or an admin can view pricing suggestions for this artwork." });
    }

    const suggestion = await this.pricingRepository.findOne({ where: { artworkId }, order: { generatedAt: "DESC" } });
    if (suggestion) return this.mapPricing(suggestion);

    const now = new Date();
    return {
      id: `fallback-${artwork.id}`,
      artworkId: artwork.id,
      suggestedMinAmount: Math.max(1, Math.round(artwork.priceAmount * 0.9)),
      suggestedMaxAmount: Math.max(1, Math.round(artwork.priceAmount * 1.1)),
      currency: artwork.priceCurrency,
      confidence: "low",
      reasonCodes: ["current_price_fallback", "insufficient_market_activity"],
      comparableListings: [],
      comparableSales: [],
      algorithm,
      sourceWindowStart: now.toISOString(),
      sourceWindowEnd: now.toISOString(),
      generatedAt: now.toISOString(),
    };
  }

  async getTrending(): Promise<TrendingCategory[]> {
    const rows = await this.demandRepository.find({ order: { generatedAt: "DESC", score: "DESC" }, take: 12 });
    return rows.map((item, index) => ({ ...this.mapDemand(item), rank: index + 1 }));
  }

  async getDemand(): Promise<DemandForecast[]> {
    const rows = await this.demandRepository.find({ order: { generatedAt: "DESC", score: "DESC" }, take: 24 });
    return rows.map((item) => this.mapDemand(item));
  }

  async getAdminHealth(actor: User): Promise<{ latestRun: IntelligenceRun | null; openAnomalies: number; highSeverityAnomalies: number; demandSignals: number; pricingSuggestions: number }> {
    this.requireAdmin(actor);
    const [latestRun, openAnomalies, highSeverityAnomalies, demandSignals, pricingSuggestions] = await Promise.all([
      this.runRepository.findOne({ where: {}, order: { createdAt: "DESC" } }),
      this.anomalyRepository.count({ where: { status: "open" } }),
      this.anomalyRepository.count({ where: { status: "open", severity: "high" } }),
      this.demandRepository.count(),
      this.pricingRepository.count(),
    ]);

    return {
      latestRun: latestRun ? this.mapRun(latestRun) : null,
      openAnomalies,
      highSeverityAnomalies,
      demandSignals,
      pricingSuggestions,
    };
  }

  async getAdminAnomalies(actor: User): Promise<MarketplaceAnomalySignal[]> {
    this.requireAdmin(actor);
    const rows = await this.anomalyRepository.find({ where: { status: "open" }, order: { severity: "DESC", detectedAt: "DESC" }, take: 50 });
    return rows.map((item) => this.mapAnomaly(item));
  }

  async refresh(actor: User, runType = "manual"): Promise<IntelligenceRun> {
    this.requireAdmin(actor);
    return this.refreshSignals(runType);
  }

  async refreshSignals(runType = "event_refresh"): Promise<IntelligenceRun> {
    const window = this.sourceWindow();
    const run = await this.runRepository.save(
      this.runRepository.create({
        runType,
        status: "processing",
        algorithm,
        sourceWindowStart: window.start,
        sourceWindowEnd: window.end,
        metadata: {},
        startedAt: new Date(),
      }),
    );

    try {
      const metadata = await this.dataSource.transaction(async (manager) => {
        const pricingCount = await this.refreshPricing(manager.query.bind(manager), window);
        const demandCount = await this.refreshDemand(manager.query.bind(manager), window);
        const performanceCount = await this.refreshArtistPerformance(manager.query.bind(manager), window);
        const behaviorCount = await this.refreshBuyerBehavior(manager.query.bind(manager), window);
        const anomalyCount = await this.refreshAnomalies(manager.query.bind(manager), window);
        return { pricingCount, demandCount, performanceCount, behaviorCount, anomalyCount };
      });

      run.status = "completed";
      run.metadata = metadata;
      run.completedAt = new Date();
      return this.mapRun(await this.runRepository.save(run));
    } catch (error) {
      run.status = "failed";
      run.lastError = error instanceof Error ? error.message : String(error);
      run.failedAt = new Date();
      await this.runRepository.save(run);
      throw error;
    }
  }

  private async refreshPricing(query: DataSource["query"], window: Window): Promise<number> {
    const rows = await query(
      `
        WITH comparable AS (
          SELECT artwork.id AS artwork_id,
                 COALESCE(percentile_cont(0.5) WITHIN GROUP (ORDER BY listing.price_amount), artwork.price_amount)::integer AS median_listing_price,
                 COUNT(listing.id)::integer AS listing_count,
                 jsonb_agg(DISTINCT jsonb_build_object('artworkId', listing_artwork.id, 'title', listing_artwork.title, 'priceAmount', listing.price_amount, 'currency', listing.price_currency)) FILTER (WHERE listing.id IS NOT NULL) AS comparable_listings
          FROM artworks artwork
          LEFT JOIN artwork_category_map source_map ON source_map.artwork_id = artwork.id
          LEFT JOIN artwork_category_map target_map ON target_map.category_id = source_map.category_id
          LEFT JOIN artworks listing_artwork ON listing_artwork.id = target_map.artwork_id AND listing_artwork.id <> artwork.id
          LEFT JOIN sale_listings listing ON listing.artwork_id = listing_artwork.id AND listing.status = 'active' AND listing.price_currency = artwork.price_currency
          WHERE artwork.deleted_at IS NULL AND artwork.status IN ('listed', 'approved', 'sold')
          GROUP BY artwork.id
        ),
        sales AS (
          SELECT artwork.id AS artwork_id,
                 COUNT(order_item.id)::integer AS sales_count,
                 COALESCE(avg(order_item.unit_price_amount), 0)::integer AS average_sale_amount,
                 jsonb_agg(DISTINCT jsonb_build_object('artworkId', sold_artwork.id, 'title', sold_artwork.title, 'priceAmount', order_item.unit_price_amount, 'currency', order_item.currency, 'soldAt', orders.created_at)) FILTER (WHERE order_item.id IS NOT NULL) AS comparable_sales
          FROM artworks artwork
          LEFT JOIN artwork_category_map source_map ON source_map.artwork_id = artwork.id
          LEFT JOIN artwork_category_map target_map ON target_map.category_id = source_map.category_id
          LEFT JOIN artworks sold_artwork ON sold_artwork.id = target_map.artwork_id
          LEFT JOIN order_items order_item ON order_item.artwork_id = sold_artwork.id
          LEFT JOIN orders ON orders.id = order_item.order_id AND orders.status = 'completed' AND orders.created_at >= $1 AND orders.created_at < $2
          WHERE artwork.deleted_at IS NULL AND artwork.status IN ('listed', 'approved', 'sold')
          GROUP BY artwork.id
        )
        INSERT INTO pricing_suggestions (
          artwork_id, suggested_min_amount, suggested_max_amount, currency, confidence, reason_codes,
          comparable_listings, comparable_sales, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT artwork.id,
               GREATEST(1, ROUND((CASE WHEN sales.sales_count > 0 THEN sales.average_sale_amount ELSE comparable.median_listing_price END) * 0.85))::integer,
               GREATEST(1, ROUND((CASE WHEN sales.sales_count > 0 THEN sales.average_sale_amount ELSE comparable.median_listing_price END) * 1.15))::integer,
               artwork.price_currency,
               CASE WHEN sales.sales_count >= 3 THEN 'high' WHEN comparable.listing_count >= 2 OR sales.sales_count > 0 THEN 'medium' ELSE 'low' END,
               jsonb_build_array(
                 CASE WHEN sales.sales_count > 0 THEN 'recent_sales' ELSE 'listing_comparables' END,
                 CASE WHEN comparable.listing_count = 0 AND sales.sales_count = 0 THEN 'current_price_fallback' ELSE 'category_market_activity' END
               ),
               COALESCE(comparable.comparable_listings, '[]'::jsonb),
               COALESCE(sales.comparable_sales, '[]'::jsonb),
               $3,
               $1,
               $2,
               now()
        FROM artworks artwork
        JOIN comparable ON comparable.artwork_id = artwork.id
        JOIN sales ON sales.artwork_id = artwork.id
        WHERE artwork.deleted_at IS NULL AND artwork.status IN ('listed', 'approved', 'sold')
        ON CONFLICT (artwork_id, algorithm, source_window_start, source_window_end)
        DO UPDATE SET suggested_min_amount = EXCLUDED.suggested_min_amount,
                      suggested_max_amount = EXCLUDED.suggested_max_amount,
                      confidence = EXCLUDED.confidence,
                      reason_codes = EXCLUDED.reason_codes,
                      comparable_listings = EXCLUDED.comparable_listings,
                      comparable_sales = EXCLUDED.comparable_sales,
                      generated_at = now()
      `,
      [window.start, window.end, algorithm],
    );
    return rows[1] ?? 0;
  }

  private async refreshDemand(query: DataSource["query"], window: Window): Promise<number> {
    const rows = await query(
      `
        WITH categories AS (
          SELECT id, name FROM artwork_categories
        ),
        search_counts AS (
          SELECT category.id, COUNT(search.id)::integer AS search_count
          FROM categories category
          LEFT JOIN search_queries search ON search.created_at >= $1 AND search.created_at < $2
            AND (search.filters->>'categoryId' = category.id::text OR lower(COALESCE(search.query, '')) LIKE '%' || lower(category.name) || '%')
          GROUP BY category.id
        ),
        listing_counts AS (
          SELECT category.id, COUNT(DISTINCT artwork.id)::integer AS listing_count
          FROM categories category
          LEFT JOIN artwork_category_map map ON map.category_id = category.id
          LEFT JOIN artworks artwork ON artwork.id = map.artwork_id AND artwork.status = 'listed' AND artwork.deleted_at IS NULL
          GROUP BY category.id
        ),
        sold_counts AS (
          SELECT category.id, COUNT(DISTINCT order_item.id)::integer AS sold_count
          FROM categories category
          LEFT JOIN artwork_category_map map ON map.category_id = category.id
          LEFT JOIN order_items order_item ON order_item.artwork_id = map.artwork_id
          LEFT JOIN orders ON orders.id = order_item.order_id AND orders.status = 'completed' AND orders.created_at >= $1 AND orders.created_at < $2
          GROUP BY category.id
        )
        INSERT INTO category_demand_snapshots (
          category_id, category_name, demand_level, trend_direction, search_count, listing_count, sold_count, score, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT category.id,
               category.name,
               CASE WHEN (COALESCE(search_counts.search_count, 0) + COALESCE(sold_counts.sold_count, 0) * 4) >= 12 THEN 'high'
                    WHEN (COALESCE(search_counts.search_count, 0) + COALESCE(sold_counts.sold_count, 0) * 4) >= 4 THEN 'medium'
                    ELSE 'low' END,
               CASE WHEN COALESCE(sold_counts.sold_count, 0) > 0 OR COALESCE(search_counts.search_count, 0) >= 3 THEN 'up'
                    WHEN COALESCE(listing_counts.listing_count, 0) = 0 THEN 'down'
                    ELSE 'flat' END,
               COALESCE(search_counts.search_count, 0),
               COALESCE(listing_counts.listing_count, 0),
               COALESCE(sold_counts.sold_count, 0),
               (COALESCE(search_counts.search_count, 0) + COALESCE(sold_counts.sold_count, 0) * 4 + COALESCE(listing_counts.listing_count, 0) * 0.5)::numeric(10, 4),
               $3,
               $1,
               $2,
               now()
        FROM categories category
        LEFT JOIN search_counts ON search_counts.id = category.id
        LEFT JOIN listing_counts ON listing_counts.id = category.id
        LEFT JOIN sold_counts ON sold_counts.id = category.id
        ON CONFLICT (category_id, category_name, algorithm, source_window_start, source_window_end)
        DO UPDATE SET demand_level = EXCLUDED.demand_level,
                      trend_direction = EXCLUDED.trend_direction,
                      search_count = EXCLUDED.search_count,
                      listing_count = EXCLUDED.listing_count,
                      sold_count = EXCLUDED.sold_count,
                      score = EXCLUDED.score,
                      generated_at = now()
      `,
      [window.start, window.end, algorithm],
    );
    return rows[1] ?? 0;
  }

  private async refreshArtistPerformance(query: DataSource["query"], window: Window): Promise<number> {
    const rows = await query(
      `
        WITH artist_stats AS (
          SELECT artist.id AS artist_id,
                 COUNT(DISTINCT artwork.id) FILTER (WHERE artwork.status = 'listed')::integer AS listed_count,
                 COUNT(DISTINCT artwork.id) FILTER (WHERE artwork.status = 'sold')::integer AS sold_count,
                 COALESCE(avg(order_item.unit_price_amount) FILTER (WHERE orders.status = 'completed'), 0)::integer AS average_sale_amount,
                 COUNT(order_item.id) FILTER (WHERE order_item.listing_type = 'resale' AND orders.status = 'completed')::integer AS resale_count,
                 COALESCE(sum(royalty.royalty_amount), 0)::integer AS royalty_amount,
                 COALESCE(max(order_item.currency), 'USD') AS currency,
                 COALESCE(jsonb_agg(DISTINCT category.name) FILTER (WHERE category.name IS NOT NULL), '[]'::jsonb) AS top_categories
          FROM artist_profiles artist
          LEFT JOIN artworks artwork ON artwork.artist_id = artist.id AND artwork.deleted_at IS NULL
          LEFT JOIN artwork_category_map map ON map.artwork_id = artwork.id
          LEFT JOIN artwork_categories category ON category.id = map.category_id
          LEFT JOIN order_items order_item ON order_item.artwork_id = artwork.id
          LEFT JOIN orders ON orders.id = order_item.order_id AND orders.status = 'completed' AND orders.created_at >= $1 AND orders.created_at < $2
          LEFT JOIN royalty_events royalty ON royalty.order_item_id = order_item.id
          GROUP BY artist.id
        )
        INSERT INTO artist_performance_snapshots (
          artist_id, listed_count, sold_count, sell_through_rate, average_sale_amount, resale_count,
          royalty_amount, currency, demand_level, top_categories, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT artist_id,
               listed_count,
               sold_count,
               CASE WHEN listed_count + sold_count = 0 THEN 0 ELSE sold_count::numeric / (listed_count + sold_count)::numeric END,
               average_sale_amount,
               resale_count,
               royalty_amount,
               currency,
               CASE WHEN sold_count >= 3 OR resale_count >= 2 THEN 'high' WHEN sold_count > 0 OR listed_count >= 3 THEN 'medium' ELSE 'low' END,
               top_categories,
               $3,
               $1,
               $2,
               now()
        FROM artist_stats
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
      [window.start, window.end, algorithm],
    );
    return rows[1] ?? 0;
  }

  private async refreshBuyerBehavior(query: DataSource["query"], window: Window): Promise<number> {
    const rows = await query(
      `
        WITH totals AS (
          SELECT COUNT(*)::integer AS search_count FROM search_queries WHERE created_at >= $1 AND created_at < $2
        ),
        orders_total AS (
          SELECT COUNT(*)::integer AS order_count FROM orders WHERE created_at >= $1 AND created_at < $2
        )
        INSERT INTO buyer_behavior_summaries (
          segment_key, category_id, category_name, search_count, order_count, conversion_rate, demand_level, algorithm, source_window_start, source_window_end, generated_at
        )
        SELECT 'all_buyers',
               NULL,
               NULL,
               totals.search_count,
               orders_total.order_count,
               CASE WHEN totals.search_count = 0 THEN 0 ELSE orders_total.order_count::numeric / totals.search_count::numeric END,
               CASE WHEN orders_total.order_count >= 5 THEN 'high' WHEN orders_total.order_count > 0 OR totals.search_count >= 5 THEN 'medium' ELSE 'low' END,
               $3,
               $1,
               $2,
               now()
        FROM totals, orders_total
        ON CONFLICT (segment_key, category_id, category_name, algorithm, source_window_start, source_window_end)
        DO UPDATE SET search_count = EXCLUDED.search_count,
                      order_count = EXCLUDED.order_count,
                      conversion_rate = EXCLUDED.conversion_rate,
                      demand_level = EXCLUDED.demand_level,
                      generated_at = now()
      `,
      [window.start, window.end, algorithm],
    );
    return rows[1] ?? 0;
  }

  private async refreshAnomalies(query: DataSource["query"], window: Window): Promise<number> {
    const priceRows = await query(
      `
        INSERT INTO marketplace_anomaly_signals (signal_type, subject_type, subject_id, severity, status, score, reason_codes, evidence, algorithm, detected_at)
        SELECT 'price_outlier',
               'artwork',
               artwork.id,
               CASE WHEN artwork.price_amount > suggestion.suggested_max_amount * 2 THEN 'high' ELSE 'medium' END,
               'open',
               CASE WHEN suggestion.suggested_max_amount = 0 THEN 0 ELSE artwork.price_amount::numeric / suggestion.suggested_max_amount::numeric END,
               jsonb_build_array('listing_price_far_above_suggestion'),
               jsonb_build_object('priceAmount', artwork.price_amount, 'suggestedMaxAmount', suggestion.suggested_max_amount, 'currency', artwork.price_currency),
               $3,
               now()
        FROM artworks artwork
        JOIN pricing_suggestions suggestion ON suggestion.artwork_id = artwork.id AND suggestion.algorithm = $3 AND suggestion.source_window_start = $1 AND suggestion.source_window_end = $2
        WHERE artwork.status = 'listed'
          AND artwork.price_amount > suggestion.suggested_max_amount * 1.75
        ON CONFLICT (signal_type, subject_type, subject_id, algorithm)
        DO UPDATE SET severity = EXCLUDED.severity,
                      status = 'open',
                      score = EXCLUDED.score,
                      reason_codes = EXCLUDED.reason_codes,
                      evidence = EXCLUDED.evidence,
                      detected_at = now()
      `,
      [window.start, window.end, algorithm],
    );
    const reservationRows = await query(
      `
        INSERT INTO marketplace_anomaly_signals (signal_type, subject_type, subject_id, severity, status, score, reason_codes, evidence, algorithm, detected_at)
        SELECT 'reservation_velocity',
               'buyer',
               orders.buyer_id,
               'medium',
               'open',
               COUNT(*)::numeric,
               jsonb_build_array('many_orders_in_window'),
               jsonb_build_object('orderCount', COUNT(*), 'windowStart', $1::timestamptz, 'windowEnd', $2::timestamptz),
               $3,
               now()
        FROM orders
        WHERE orders.created_at >= $1 AND orders.created_at < $2
        GROUP BY orders.buyer_id
        HAVING COUNT(*) >= 5
        ON CONFLICT (signal_type, subject_type, subject_id, algorithm)
        DO UPDATE SET status = 'open',
                      score = EXCLUDED.score,
                      reason_codes = EXCLUDED.reason_codes,
                      evidence = EXCLUDED.evidence,
                      detected_at = now()
      `,
      [window.start, window.end, algorithm],
    );
    return (priceRows[1] ?? 0) + (reservationRows[1] ?? 0);
  }

  private sourceWindow(): Window {
    const end = new Date();
    end.setUTCHours(24, 0, 0, 0);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 30);
    return { start, end };
  }

  private requireAdmin(actor: User): void {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can access intelligence operations." });
    }
  }

  private mapPricing(item: PricingSuggestionEntity): PricingSuggestion {
    return {
      id: item.id,
      artworkId: item.artworkId,
      suggestedMinAmount: item.suggestedMinAmount,
      suggestedMaxAmount: item.suggestedMaxAmount,
      currency: item.currency,
      confidence: item.confidence,
      reasonCodes: item.reasonCodes,
      comparableListings: item.comparableListings as PricingSuggestion["comparableListings"],
      comparableSales: item.comparableSales as PricingSuggestion["comparableSales"],
      algorithm: item.algorithm,
      sourceWindowStart: item.sourceWindowStart.toISOString(),
      sourceWindowEnd: item.sourceWindowEnd.toISOString(),
      generatedAt: item.generatedAt.toISOString(),
    };
  }

  private mapDemand(item: CategoryDemandSnapshotEntity): DemandForecast {
    return {
      id: item.id,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      demandLevel: item.demandLevel,
      trendDirection: item.trendDirection,
      searchCount: item.searchCount,
      listingCount: item.listingCount,
      soldCount: item.soldCount,
      score: Number(item.score),
      algorithm: item.algorithm,
      sourceWindowStart: item.sourceWindowStart.toISOString(),
      sourceWindowEnd: item.sourceWindowEnd.toISOString(),
      generatedAt: item.generatedAt.toISOString(),
    };
  }

  private mapPerformance(item: ArtistPerformanceSnapshotEntity): ArtistPerformanceInsight {
    return {
      id: item.id,
      artistId: item.artistId,
      listedCount: item.listedCount,
      soldCount: item.soldCount,
      sellThroughRate: Number(item.sellThroughRate),
      averageSaleAmount: item.averageSaleAmount,
      resaleCount: item.resaleCount,
      royaltyAmount: item.royaltyAmount,
      currency: item.currency,
      demandLevel: item.demandLevel,
      topCategories: item.topCategories,
      algorithm: item.algorithm,
      sourceWindowStart: item.sourceWindowStart.toISOString(),
      sourceWindowEnd: item.sourceWindowEnd.toISOString(),
      generatedAt: item.generatedAt.toISOString(),
    };
  }

  private mapBehavior(item: BuyerBehaviorSummaryEntity): BuyerBehaviorSignal {
    return {
      id: item.id,
      segmentKey: item.segmentKey,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      searchCount: item.searchCount,
      orderCount: item.orderCount,
      conversionRate: Number(item.conversionRate),
      demandLevel: item.demandLevel,
      algorithm: item.algorithm,
      sourceWindowStart: item.sourceWindowStart.toISOString(),
      sourceWindowEnd: item.sourceWindowEnd.toISOString(),
      generatedAt: item.generatedAt.toISOString(),
    };
  }

  private mapAnomaly(item: MarketplaceAnomalySignalEntity): MarketplaceAnomalySignal {
    return {
      id: item.id,
      signalType: item.signalType,
      subjectType: item.subjectType,
      subjectId: item.subjectId,
      severity: item.severity,
      status: item.status,
      score: Number(item.score),
      reasonCodes: item.reasonCodes,
      evidence: item.evidence,
      algorithm: item.algorithm,
      detectedAt: item.detectedAt.toISOString(),
    };
  }

  private mapRun(item: IntelligenceRunEntity): IntelligenceRun {
    return {
      id: item.id,
      runType: item.runType,
      status: item.status as IntelligenceRun["status"],
      algorithm: item.algorithm,
      sourceWindowStart: item.sourceWindowStart.toISOString(),
      sourceWindowEnd: item.sourceWindowEnd.toISOString(),
      metadata: item.metadata,
      lastError: item.lastError,
      startedAt: item.startedAt?.toISOString() ?? null,
      completedAt: item.completedAt?.toISOString() ?? null,
      failedAt: item.failedAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    };
  }
}
