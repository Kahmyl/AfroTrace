import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Order } from "../../orders/entities/order.entity";
import { Payment } from "./payment.entity";
import { LedgerEntryType } from "../enums/payment.enum";

@Entity({ name: "ledger_entries" })
@Index("idx_ledger_entries_order_id", ["orderId"])
@Index("idx_ledger_entries_payment_id", ["paymentId"])
@Index("idx_ledger_entries_group_id", ["groupId"])
export class LedgerEntry {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "group_id", type: "uuid" })
  groupId!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ type: "text" })
  type!: LedgerEntryType;

  @Column({ name: "account_key", type: "varchar", length: 160 })
  accountKey!: string;

  @Column({ name: "amount", type: "integer" })
  amount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ type: "jsonb", nullable: true })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Order, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;
}
