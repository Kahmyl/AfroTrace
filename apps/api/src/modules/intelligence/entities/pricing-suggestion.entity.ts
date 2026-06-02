import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "pricing_suggestions" })
@Index("idx_pricing_suggestions_artwork_generated", ["artworkId", "generatedAt"])
@Unique("uq_pricing_suggestions_artwork_algorithm_window", ["artworkId", "algorithm", "sourceWindowStart", "sourceWindowEnd"])
export class PricingSuggestionEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "suggested_min_amount", type: "integer" })
  suggestedMinAmount!: number;

  @Column({ name: "suggested_max_amount", type: "integer" })
  suggestedMaxAmount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ type: "text" })
  confidence!: "low" | "medium" | "high";

  @Column({ name: "reason_codes", type: "jsonb", default: [] })
  reasonCodes!: string[];

  @Column({ name: "comparable_listings", type: "jsonb", default: [] })
  comparableListings!: Array<Record<string, unknown>>;

  @Column({ name: "comparable_sales", type: "jsonb", default: [] })
  comparableSales!: Array<Record<string, unknown>>;

  @Column({ type: "text" })
  algorithm!: string;

  @Column({ name: "source_window_start", type: "timestamptz" })
  sourceWindowStart!: Date;

  @Column({ name: "source_window_end", type: "timestamptz" })
  sourceWindowEnd!: Date;

  @Column({ name: "generated_at", type: "timestamptz" })
  generatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;
}
