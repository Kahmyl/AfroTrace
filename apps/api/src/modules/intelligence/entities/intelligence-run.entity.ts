import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "intelligence_runs" })
@Index("idx_intelligence_runs_status", ["status"])
@Index("idx_intelligence_runs_type_created", ["runType", "createdAt"])
export class IntelligenceRunEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "run_type", type: "text" })
  runType!: string;

  @Column({ type: "text", default: "queued" })
  status!: string;

  @Column({ type: "text" })
  algorithm!: string;

  @Column({ name: "source_window_start", type: "timestamptz" })
  sourceWindowStart!: Date;

  @Column({ name: "source_window_end", type: "timestamptz" })
  sourceWindowEnd!: Date;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError!: string | null;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt!: Date | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "failed_at", type: "timestamptz", nullable: true })
  failedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
