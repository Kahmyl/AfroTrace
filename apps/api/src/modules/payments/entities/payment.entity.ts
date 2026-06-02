import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Order } from "../../orders/entities/order.entity";
import { User } from "../../users/entities/user.entity";
import { PaymentProvider, PaymentRecordStatus } from "../enums/payment.enum";

@Entity({ name: "payments" })
@Index("idx_payments_order_id", ["orderId"])
@Index("idx_payments_status", ["status"])
@Index("idx_payments_provider_reference", ["providerReference"], { unique: true, where: "provider_reference IS NOT NULL" })
@Index("idx_payments_provider_intent_id", ["providerPaymentIntentId"], { unique: true, where: "provider_payment_intent_id IS NOT NULL" })
@Index("idx_payments_provider_charge_id", ["providerChargeId"], { where: "provider_charge_id IS NOT NULL" })
export class Payment {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "buyer_id", type: "uuid" })
  buyerId!: string;

  @Column({ type: "text", default: PaymentProvider.InternalLedger })
  provider!: PaymentProvider;

  @Column({ type: "text", default: PaymentRecordStatus.Created })
  status!: PaymentRecordStatus;

  @Column({ name: "amount", type: "integer" })
  amount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ name: "provider_reference", type: "varchar", length: 120, nullable: true })
  providerReference!: string | null;

  @Column({ name: "provider_payment_intent_id", type: "varchar", length: 160, nullable: true })
  providerPaymentIntentId!: string | null;

  @Column({ name: "provider_charge_id", type: "varchar", length: 160, nullable: true })
  providerChargeId!: string | null;

  @Column({ name: "provider_status", type: "varchar", length: 80, nullable: true })
  providerStatus!: string | null;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason!: string | null;

  @Column({ name: "receipt_url", type: "text", nullable: true })
  receiptUrl!: string | null;

  @Column({ name: "provider_metadata", type: "jsonb", default: () => "'{}'::jsonb" })
  providerMetadata!: Record<string, unknown>;

  @Column({ name: "paid_at", type: "timestamptz", nullable: true })
  paidAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Order, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "buyer_id" })
  buyer!: User;
}
