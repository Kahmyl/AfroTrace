import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "artwork_ai_metadata" })
@Index("idx_artwork_ai_metadata_artwork_id", ["artworkId"])
@Index("idx_artwork_ai_metadata_status", ["status"])
@Unique("uq_artwork_ai_metadata_artwork", ["artworkId"])
export class ArtworkAiMetadata {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ type: "jsonb", default: [] })
  tags!: string[];

  @Column({ type: "jsonb", default: [] })
  themes!: string[];

  @Column({ type: "jsonb", default: [] })
  materials!: string[];

  @Column({ type: "text", nullable: true })
  style!: string | null;

  @Column({ name: "culture_hints", type: "jsonb", default: [] })
  cultureHints!: string[];

  @Column({ name: "suggested_description", type: "text", nullable: true })
  suggestedDescription!: string | null;

  @Column({ name: "confidence_score", type: "numeric", precision: 5, scale: 4, nullable: true })
  confidenceScore!: string | null;

  @Column({ type: "text", nullable: true })
  model!: string | null;

  @Column({ type: "text", default: "suggested" })
  status!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;
}
