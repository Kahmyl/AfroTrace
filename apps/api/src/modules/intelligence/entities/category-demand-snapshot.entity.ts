import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { ArtworkCategory } from "../../artworks/entities/artwork-category.entity";

@Entity({ name: "category_demand_snapshots" })
@Index("idx_category_demand_snapshots_score", ["score", "generatedAt"])
@Unique("uq_category_demand_snapshots_category_algorithm_window", ["categoryId", "categoryName", "algorithm", "sourceWindowStart", "sourceWindowEnd"])
export class CategoryDemandSnapshotEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "category_id", type: "uuid", nullable: true })
  categoryId!: string | null;

  @Column({ name: "category_name", type: "text", nullable: true })
  categoryName!: string | null;

  @Column({ name: "demand_level", type: "text" })
  demandLevel!: "low" | "medium" | "high";

  @Column({ name: "trend_direction", type: "text" })
  trendDirection!: "down" | "flat" | "up";

  @Column({ name: "search_count", type: "integer", default: 0 })
  searchCount!: number;

  @Column({ name: "listing_count", type: "integer", default: 0 })
  listingCount!: number;

  @Column({ name: "sold_count", type: "integer", default: 0 })
  soldCount!: number;

  @Column({ type: "numeric", precision: 10, scale: 4, default: 0 })
  score!: string;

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
