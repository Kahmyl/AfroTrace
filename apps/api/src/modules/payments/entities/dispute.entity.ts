import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Order } from "../../orders/entities/order.entity";
import { DisputeStatus } from "../enums/payment.enum";
import { Payment } from "./payment.entity";

@Entity({ name: "disputes" })
@Index("idx_disputes_provider_dispute_id", ["providerDisputeId"], { unique: true })
@Index("idx_disputes_status", ["status"])
@Index("idx_disputes_payment_id", ["paymentId"])
export class Dispute {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ name: "order_id", type: "uuid", nullable: true })
  orderId!: string | null;

  @Column({ name: "provider_dispute_id", type: "varchar", length: 160 })
  providerDisputeId!: string;

  @Column({ name: "provider_charge_id", type: "varchar", length: 160, nullable: true })
  providerChargeId!: string | null;

  @Column({ type: "integer" })
  amount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ type: "text" })
  status!: DisputeStatus;

  @Column({ name: "provider_status", type: "varchar", length: 80, nullable: true })
  providerStatus!: string | null;

  @Column({ name: "reason", type: "varchar", length: 120, nullable: true })
  reason!: string | null;

  @Column({ name: "evidence_due_at", type: "timestamptz", nullable: true })
  evidenceDueAt!: Date | null;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;

  @ManyToOne(() => Order, { onDelete: "SET NULL" })
  @JoinColumn({ name: "order_id" })
  order!: Order | null;
}
