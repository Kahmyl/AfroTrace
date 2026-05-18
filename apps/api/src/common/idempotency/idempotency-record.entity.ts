import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";

export enum IdempotencyRecordStatus {
  Processing = "processing",
  Completed = "completed",
  Failed = "failed",
}

@Entity({ name: "idempotency_records" })
@Unique("uq_idempotency_records_scope_key_actor", ["scope", "key", "actorId"])
@Index("idx_idempotency_records_scope_key", ["scope", "key"])
@Index("idx_idempotency_records_expires_at", ["expiresAt"])
export class IdempotencyRecord {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 80 })
  scope!: string;

  @Column({ type: "varchar", length: 160 })
  key!: string;

  @Column({ name: "actor_id", type: "uuid", nullable: true })
  actorId!: string | null;

  @Column({ name: "request_hash", type: "varchar", length: 128 })
  requestHash!: string;

  @Column({ type: "varchar", length: 32, default: IdempotencyRecordStatus.Processing })
  status!: IdempotencyRecordStatus;

  @Column({ name: "response_body", type: "jsonb", nullable: true })
  responseBody!: Record<string, unknown> | null;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
