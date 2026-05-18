import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "ai_processing_jobs" })
@Index("idx_ai_processing_jobs_artwork_id", ["artworkId"])
@Index("idx_ai_processing_jobs_status", ["status"])
@Index("idx_ai_processing_jobs_job_type", ["jobType"])
@Index("idx_ai_processing_jobs_created_at", ["createdAt"])
export class AiProcessingJob {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid", nullable: true })
  artworkId!: string | null;

  @Column({ name: "job_type", type: "text" })
  jobType!: string;

  @Column({ type: "text", default: "queued" })
  status!: string;

  @Column({ type: "integer", default: 0 })
  attempts!: number;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError!: string | null;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt!: Date | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "failed_at", type: "timestamptz", nullable: true })
  failedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork | null;
}
