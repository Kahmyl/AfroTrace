import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "artist_verifications" })
@Index("idx_artist_verifications_artist_profile_id", ["artistProfileId"])
@Index("idx_artist_verifications_status", ["status"])
@Index("idx_artist_verifications_reviewed_by", ["reviewedBy"])
@Index("idx_artist_verifications_created_at", ["createdAt"])
export class ArtistVerification {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artist_profile_id", type: "uuid" })
  artistProfileId!: string;

  @Column({ type: "text", default: "pending" })
  status!: string;

  @Column({ name: "submitted_at", type: "timestamptz", nullable: true })
  submittedAt!: Date | null;

  @Column({ name: "reviewed_at", type: "timestamptz", nullable: true })
  reviewedAt!: Date | null;

  @Column({ name: "reviewed_by", type: "uuid", nullable: true })
  reviewedBy!: string | null;

  @Column({ name: "verification_notes", type: "text", nullable: true })
  verificationNotes!: string | null;

  @Column({ name: "rejection_reason", type: "text", nullable: true })
  rejectionReason!: string | null;

  @Column({ type: "jsonb", default: {} })
  evidence!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => ArtistProfile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artist_profile_id" })
  artistProfile!: ArtistProfile;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "reviewed_by" })
  reviewer!: User | null;
}
