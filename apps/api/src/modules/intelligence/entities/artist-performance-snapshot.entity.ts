import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";

@Entity({ name: "artist_performance_snapshots" })
@Index("idx_artist_performance_snapshots_artist_generated", ["artistId", "generatedAt"])
@Unique("uq_artist_performance_snapshots_artist_algorithm_window", ["artistId", "algorithm", "sourceWindowStart", "sourceWindowEnd"])
export class ArtistPerformanceSnapshotEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artist_id", type: "uuid" })
  artistId!: string;

  @Column({ name: "listed_count", type: "integer", default: 0 })
  listedCount!: number;

  @Column({ name: "sold_count", type: "integer", default: 0 })
  soldCount!: number;

  @Column({ name: "sell_through_rate", type: "numeric", precision: 8, scale: 4, default: 0 })
  sellThroughRate!: string;

  @Column({ name: "average_sale_amount", type: "integer", default: 0 })
  averageSaleAmount!: number;

  @Column({ name: "resale_count", type: "integer", default: 0 })
  resaleCount!: number;

  @Column({ name: "royalty_amount", type: "integer", default: 0 })
  royaltyAmount!: number;

  @Column({ type: "varchar", length: 3, default: "USD" })
  currency!: string;

  @Column({ name: "demand_level", type: "text" })
  demandLevel!: "low" | "medium" | "high";

  @Column({ name: "top_categories", type: "jsonb", default: [] })
  topCategories!: string[];

  @Column({ type: "text" })
  algorithm!: string;

  @Column({ name: "source_window_start", type: "timestamptz" })
  sourceWindowStart!: Date;

  @Column({ name: "source_window_end", type: "timestamptz" })
  sourceWindowEnd!: Date;

  @Column({ name: "generated_at", type: "timestamptz" })
  generatedAt!: Date;

  @ManyToOne(() => ArtistProfile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artist_id" })
  artist!: ArtistProfile;
}
