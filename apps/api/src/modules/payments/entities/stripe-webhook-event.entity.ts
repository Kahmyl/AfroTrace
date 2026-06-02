import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { StripeWebhookProcessingStatus } from "../enums/payment.enum";

@Entity({ name: "stripe_webhook_events" })
@Index("idx_stripe_webhook_events_event_id", ["eventId"], { unique: true })
@Index("idx_stripe_webhook_events_type_status", ["eventType", "status"])
@Index("idx_stripe_webhook_events_created_at", ["createdAt"])
export class StripeWebhookEvent {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "event_id", type: "varchar", length: 160 })
  eventId!: string;

  @Column({ name: "event_type", type: "varchar", length: 120 })
  eventType!: string;

  @Column({ type: "text", default: StripeWebhookProcessingStatus.Received })
  status!: StripeWebhookProcessingStatus;

  @Column({ name: "payload_hash", type: "varchar", length: 128 })
  payloadHash!: string;

  @Column({ type: "integer", default: 0 })
  attempts!: number;

  @Column({ name: "last_error", type: "text", nullable: true })
  lastError!: string | null;

  @Column({ name: "signature_valid", type: "boolean", default: true })
  signatureValid!: boolean;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
