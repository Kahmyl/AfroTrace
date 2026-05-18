import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "wallet_nonces" })
@Index("idx_wallet_nonces_user_id", ["userId"])
@Index("idx_wallet_nonces_wallet_address", ["walletAddress"])
@Index("idx_wallet_nonces_nonce", ["nonce"], { unique: true })
@Index("idx_wallet_nonces_expires_at", ["expiresAt"])
export class WalletNonce {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ name: "wallet_address", type: "varchar", length: 128 })
  walletAddress!: string;

  @Column({ type: "varchar", length: 128, unique: true })
  nonce!: string;

  @Column({ type: "text" })
  message!: string;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "used_at", type: "timestamptz", nullable: true })
  usedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;
}
