import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { PaymentReconciliationStatus } from "../enums/payment.enum";
import { Payment } from "./payment.entity";

@Entity({ name: "payment_reconciliations" })
@Index("idx_payment_reconciliations_status", ["status"])
@Index("idx_payment_reconciliations_payment_id", ["paymentId"])
@Index("idx_payment_reconciliations_created_at", ["createdAt"])
export class PaymentReconciliation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ name: "provider_reference", type: "varchar", length: 160, nullable: true })
  providerReference!: string | null;

  @Column({ name: "mismatch_type", type: "varchar", length: 120 })
  mismatchType!: string;

  @Column({ type: "text", default: PaymentReconciliationStatus.Open })
  status!: PaymentReconciliationStatus;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  details!: Record<string, unknown>;

  @Column({ name: "repair_action", type: "text", nullable: true })
  repairAction!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;
}
