import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { OrderStatus } from "../enums/order-status.enum";
import { PaymentStatus } from "../enums/payment-status.enum";
import { OrderItem } from "./order-item.entity";

@Entity({ name: "orders" })
@Index("idx_orders_buyer_id", ["buyerId"])
@Index("idx_orders_status", ["status"])
@Index("idx_orders_payment_status", ["paymentStatus"])
@Index("idx_orders_created_at", ["createdAt"])
export class Order {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "buyer_id", type: "uuid" })
  buyerId!: string;

  @Column({ name: "order_number", type: "varchar", length: 40, unique: true })
  orderNumber!: string;

  @Column({ type: "enum", enum: OrderStatus, enumName: "order_status", default: OrderStatus.Pending })
  status!: OrderStatus;

  @Column({ name: "subtotal_amount", type: "integer" })
  subtotalAmount!: number;

  @Column({ name: "platform_fee_amount", type: "integer" })
  platformFeeAmount!: number;

  @Column({ name: "total_amount", type: "integer" })
  totalAmount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ name: "payment_status", type: "enum", enum: PaymentStatus, enumName: "payment_status", default: PaymentStatus.Unpaid })
  paymentStatus!: PaymentStatus;

  @Column({ name: "settlement_status", type: "text", default: "pending" })
  settlementStatus!: string;

  @Column({ name: "transfer_status", type: "text", default: "not_required" })
  transferStatus!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => User, (user) => user.orders, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "buyer_id" })
  buyer!: User;

  @OneToMany(() => OrderItem, (orderItem) => orderItem.order)
  items?: OrderItem[];
}
