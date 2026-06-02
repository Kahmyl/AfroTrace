import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Order } from "../../orders/entities/order.entity";
import { User } from "../../users/entities/user.entity";
import { PaymentAttemptStatus, PaymentProvider } from "../enums/payment.enum";
import { Payment } from "./payment.entity";

@Entity({ name: "payment_attempts" })
@Index("idx_payment_attempts_order_id", ["orderId"])
@Index("idx_payment_attempts_payment_id", ["paymentId"])
@Index("idx_payment_attempts_idempotency", ["idempotencyKey"], { where: "idempotency_key IS NOT NULL" })
export class PaymentAttempt {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ name: "buyer_id", type: "uuid" })
  buyerId!: string;

  @Column({ type: "text" })
  provider!: PaymentProvider;

  @Column({ type: "text", default: PaymentAttemptStatus.Created })
  status!: PaymentAttemptStatus;

  @Column({ name: "idempotency_key", type: "varchar", length: 160, nullable: true })
  idempotencyKey!: string | null;

  @Column({ name: "provider_reference", type: "varchar", length: 160, nullable: true })
  providerReference!: string | null;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason!: string | null;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Order, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "buyer_id" })
  buyer!: User;
}
