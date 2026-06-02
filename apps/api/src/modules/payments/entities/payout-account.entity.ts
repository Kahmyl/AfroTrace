import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { PaymentProvider, PayoutAccountStatus } from "../enums/payment.enum";

@Entity({ name: "payout_accounts" })
@Index("idx_payout_accounts_user_provider", ["userId", "provider"], { unique: true })
@Index("idx_payout_accounts_provider_account_id", ["providerAccountId"], { unique: true })
@Index("idx_payout_accounts_status", ["status"])
export class PayoutAccount {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ type: "text" })
  provider!: PaymentProvider;

  @Column({ name: "provider_account_id", type: "varchar", length: 160 })
  providerAccountId!: string;

  @Column({ type: "text", default: PayoutAccountStatus.Created })
  status!: PayoutAccountStatus;

  @Column({ name: "charges_enabled", type: "boolean", default: false })
  chargesEnabled!: boolean;

  @Column({ name: "payouts_enabled", type: "boolean", default: false })
  payoutsEnabled!: boolean;

  @Column({ name: "details_submitted", type: "boolean", default: false })
  detailsSubmitted!: boolean;

  @Column({ name: "requirements_due", type: "jsonb", default: () => "'[]'::jsonb" })
  requirementsDue!: string[];

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id" })
  user!: User;
}
