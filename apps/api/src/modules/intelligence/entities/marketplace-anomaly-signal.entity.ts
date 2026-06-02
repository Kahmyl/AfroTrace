import { Column, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";

@Entity({ name: "marketplace_anomaly_signals" })
@Index("idx_marketplace_anomaly_signals_status_severity", ["status", "severity", "detectedAt"])
@Unique("uq_marketplace_anomaly_signal", ["signalType", "subjectType", "subjectId", "algorithm"])
export class MarketplaceAnomalySignalEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "signal_type", type: "text" })
  signalType!: string;

  @Column({ name: "subject_type", type: "text" })
  subjectType!: string;

  @Column({ name: "subject_id", type: "uuid", nullable: true })
  subjectId!: string | null;

  @Column({ type: "text" })
  severity!: "low" | "medium" | "high";

  @Column({ type: "text", default: "open" })
  status!: "open" | "reviewing" | "dismissed" | "resolved";

  @Column({ type: "numeric", precision: 10, scale: 4, default: 0 })
  score!: string;

  @Column({ name: "reason_codes", type: "jsonb", default: [] })
  reasonCodes!: string[];

  @Column({ type: "jsonb", default: {} })
  evidence!: Record<string, unknown>;

  @Column({ type: "text" })
  algorithm!: string;

  @Column({ name: "detected_at", type: "timestamptz" })
  detectedAt!: Date;
}
