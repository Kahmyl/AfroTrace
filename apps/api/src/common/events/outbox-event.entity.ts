import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

export enum OutboxEventStatus {
  Pending = "pending",
  Processing = "processing",
  Published = "published",
  Failed = "failed",
}

@Entity({ name: "outbox_events" })
@Index("idx_outbox_events_status_created_at", ["status", "createdAt"])
@Index("idx_outbox_events_name", ["name"])
@Index("idx_outbox_events_request_id", ["requestId"])
export class OutboxEvent {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ type: "jsonb" })
  payload!: Record<string, unknown>;

  @Column({ name: "actor_id", type: "uuid", nullable: true })
  actorId!: string | null;

  @Column({ name: "request_id", type: "varchar", length: 120, nullable: true })
  requestId!: string | null;

  @Column({ name: "correlation_id", type: "varchar", length: 120, nullable: true })
  correlationId!: string | null;

  @Column({ type: "varchar", length: 32, default: OutboxEventStatus.Pending })
  status!: OutboxEventStatus;

  @Column({ type: "integer", default: 0 })
  attempts!: number;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError!: string | null;

  @Column({ name: "available_at", type: "timestamptz", default: () => "now()" })
  availableAt!: Date;

  @Column({ name: "locked_at", type: "timestamptz", nullable: true })
  lockedAt!: Date | null;

  @Column({ name: "published_at", type: "timestamptz", nullable: true })
  publishedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
