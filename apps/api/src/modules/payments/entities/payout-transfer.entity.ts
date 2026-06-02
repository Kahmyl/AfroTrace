import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { PaymentProvider, PayoutTransferStatus } from "../enums/payment.enum";
import { Payment } from "./payment.entity";
import { Payout } from "./payout.entity";
import { PayoutAccount } from "./payout-account.entity";

@Entity({ name: "payout_transfers" })
@Index("idx_payout_transfers_payout_id", ["payoutId"])
@Index("idx_payout_transfers_payment_id", ["paymentId"])
@Index("idx_payout_transfers_provider_transfer_id", ["providerTransferId"], { unique: true, where: "provider_transfer_id IS NOT NULL" })
@Index("idx_payout_transfers_status", ["status"])
export class PayoutTransfer {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "payout_id", type: "uuid" })
  payoutId!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ name: "payout_account_id", type: "uuid", nullable: true })
  payoutAccountId!: string | null;

  @Column({ type: "text" })
  provider!: PaymentProvider;

  @Column({ name: "provider_transfer_id", type: "varchar", length: 160, nullable: true })
  providerTransferId!: string | null;

  @Column({ type: "text", default: PayoutTransferStatus.Pending })
  status!: PayoutTransferStatus;

  @Column({ type: "integer" })
  amount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ name: "reversal_status", type: "varchar", length: 80, nullable: true })
  reversalStatus!: string | null;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason!: string | null;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Payout, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "payout_id" })
  payout!: Payout;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;

  @ManyToOne(() => PayoutAccount, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payout_account_id" })
  payoutAccount!: PayoutAccount | null;
}
