import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "artwork_duplicate_checks" })
@Index("idx_artwork_duplicate_checks_artwork_id", ["artworkId"])
@Index("idx_artwork_duplicate_checks_status", ["status"])
@Index("idx_artwork_duplicate_checks_created_at", ["createdAt"])
@Unique("uq_artwork_duplicate_check", ["artworkId"])
export class ArtworkDuplicateCheck {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ type: "text", default: "pending" })
  status!: string;

  @Column({ name: "exact_hash_match", type: "boolean", default: false })
  exactHashMatch!: boolean;

  @Column({ name: "perceptual_match", type: "boolean", default: false })
  perceptualMatch!: boolean;

  @Column({ name: "visual_similarity_match", type: "boolean", default: false })
  visualSimilarityMatch!: boolean;

  @Column({ name: "text_similarity_match", type: "boolean", default: false })
  textSimilarityMatch!: boolean;

  @Column({ name: "highest_similarity_score", type: "numeric", precision: 8, scale: 6, nullable: true })
  highestSimilarityScore!: string | null;

  @Column({ name: "matched_artworks", type: "jsonb", default: [] })
  matchedArtworks!: Array<Record<string, unknown>>;

  @Column({ name: "reviewed_by", type: "uuid", nullable: true })
  reviewedBy!: string | null;

  @Column({ name: "reviewed_at", type: "timestamptz", nullable: true })
  reviewedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "reviewed_by" })
  reviewer!: User | null;
}
