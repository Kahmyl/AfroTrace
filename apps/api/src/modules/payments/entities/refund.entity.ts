import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Order } from "../../orders/entities/order.entity";
import { User } from "../../users/entities/user.entity";
import { RefundStatus } from "../enums/payment.enum";
import { Payment } from "./payment.entity";

@Entity({ name: "refunds" })
@Index("idx_refunds_payment_id", ["paymentId"])
@Index("idx_refunds_status", ["status"])
@Index("idx_refunds_provider_refund_id", ["providerRefundId"], { unique: true, where: "provider_refund_id IS NOT NULL" })
export class Refund {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "payment_id", type: "uuid" })
  paymentId!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "requested_by", type: "uuid", nullable: true })
  requestedBy!: string | null;

  @Column({ type: "integer" })
  amount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ type: "text", default: RefundStatus.Requested })
  status!: RefundStatus;

  @Column({ name: "provider_refund_id", type: "varchar", length: 160, nullable: true })
  providerRefundId!: string | null;

  @Column({ type: "text", nullable: true })
  reason!: string | null;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason!: string | null;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Payment, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment;

  @ManyToOne(() => Order, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "requested_by" })
  requester!: User | null;
}
