import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

@Entity({ name: "audit_logs" })
@Index("idx_audit_logs_actor_id", ["actorId"])
@Index("idx_audit_logs_action", ["action"])
@Index("idx_audit_logs_entity", ["entityType", "entityId"])
@Index("idx_audit_logs_request_id", ["requestId"])
@Index("idx_audit_logs_created_at", ["createdAt"])
export class AuditLog {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "actor_id", type: "uuid", nullable: true })
  actorId!: string | null;

  @Column({ type: "varchar", length: 120 })
  action!: string;

  @Column({ name: "entity_type", type: "varchar", length: 80 })
  entityType!: string;

  @Column({ name: "entity_id", type: "uuid" })
  entityId!: string;

  @Column({ type: "jsonb", nullable: true })
  metadata!: Record<string, unknown> | null;

  @Column({ name: "request_id", type: "varchar", length: 120, nullable: true })
  requestId!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
