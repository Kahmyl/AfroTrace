import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Order } from "../../orders/entities/order.entity";
import { Payment } from "./payment.entity";
import { PayoutStatus, PayoutType } from "../enums/payment.enum";

@Entity({ name: "payouts" })
@Index("idx_payouts_order_id", ["orderId"])
@Index("idx_payouts_recipient_user_id", ["recipientUserId"])
@Index("idx_payouts_status", ["status"])
export class Payout {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ name: "recipient_user_id", type: "uuid" })
  recipientUserId!: string;

  @Column({ type: "text" })
  type!: PayoutType;

  @Column({ type: "text", default: PayoutStatus.Pending })
  status!: PayoutStatus;

  @Column({ type: "integer" })
  amount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ name: "paid_at", type: "timestamptz", nullable: true })
  paidAt!: Date | null;

  @Column({ name: "available_at", type: "timestamptz", nullable: true })
  availableAt!: Date | null;

  @Column({ name: "provider_transfer_id", type: "varchar", length: 160, nullable: true })
  providerTransferId!: string | null;

  @Column({ name: "provider_status", type: "varchar", length: 80, nullable: true })
  providerStatus!: string | null;

  @Column({ name: "provider_metadata", type: "jsonb", default: () => "'{}'::jsonb" })
  providerMetadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Order, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;
}
