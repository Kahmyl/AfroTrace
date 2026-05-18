import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "artwork_verifications" })
@Index("idx_artwork_verifications_artwork_id", ["artworkId"])
@Index("idx_artwork_verifications_status", ["status"])
@Index("idx_artwork_verifications_reviewed_by", ["reviewedBy"])
@Index("idx_artwork_verifications_created_at", ["createdAt"])
@Unique("uq_artwork_verification", ["artworkId"])
export class ArtworkVerification {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ type: "text", default: "pending" })
  status!: string;

  @Column({ name: "submitted_at", type: "timestamptz", nullable: true })
  submittedAt!: Date | null;

  @Column({ name: "reviewed_at", type: "timestamptz", nullable: true })
  reviewedAt!: Date | null;

  @Column({ name: "reviewed_by", type: "uuid", nullable: true })
  reviewedBy!: string | null;

  @Column({ name: "verification_score", type: "numeric", precision: 5, scale: 4, nullable: true })
  verificationScore!: string | null;

  @Column({ name: "metadata_valid", type: "boolean", default: false })
  metadataValid!: boolean;

  @Column({ name: "image_hash_valid", type: "boolean", default: false })
  imageHashValid!: boolean;

  @Column({ name: "duplicate_check_passed", type: "boolean", default: false })
  duplicateCheckPassed!: boolean;

  @Column({ name: "artist_verified", type: "boolean", default: false })
  artistVerified!: boolean;

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason!: string | null;

  @Column({ name: "admin_notes", type: "text", nullable: true })
  adminNotes!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "reviewed_by" })
  reviewer!: User | null;
}
