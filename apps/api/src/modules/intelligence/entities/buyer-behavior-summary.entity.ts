import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { ArtworkCategory } from "../../artworks/entities/artwork-category.entity";

@Entity({ name: "buyer_behavior_summaries" })
@Index("idx_buyer_behavior_summaries_segment_generated", ["segmentKey", "generatedAt"])
@Unique("uq_buyer_behavior_summaries_segment_category_algorithm_window", ["segmentKey", "categoryId", "categoryName", "algorithm", "sourceWindowStart", "sourceWindowEnd"])
export class BuyerBehaviorSummaryEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "segment_key", type: "text" })
  segmentKey!: string;

  @Column({ name: "category_id", type: "uuid", nullable: true })
  categoryId!: string | null;

  @Column({ name: "category_name", type: "text", nullable: true })
  categoryName!: string | null;

  @Column({ name: "search_count", type: "integer", default: 0 })
  searchCount!: number;

  @Column({ name: "order_count", type: "integer", default: 0 })
  orderCount!: number;

  @Column({ name: "conversion_rate", type: "numeric", precision: 8, scale: 4, default: 0 })
  conversionRate!: string;

  @Column({ name: "demand_level", type: "text" })
  demandLevel!: "low" | "medium" | "high";

  @Column({ type: "text" })
  algorithm!: string;

  @Column({ name: "source_window_start", type: "timestamptz" })
  sourceWindowStart!: Date;

  @Column({ name: "source_window_end", type: "timestamptz" })
  sourceWindowEnd!: Date;

  @Column({ name: "generated_at", type: "timestamptz" })
  generatedAt!: Date;

  @ManyToOne(() => ArtworkCategory, { onDelete: "SET NULL" })
  @JoinColumn({ name: "category_id" })
  category!: ArtworkCategory | null;
}
