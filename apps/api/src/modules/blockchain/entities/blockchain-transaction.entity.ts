import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

@Entity({ name: "blockchain_transactions" })
@Index("idx_blockchain_transactions_tx_hash", ["txHash"], { unique: true, where: "tx_hash IS NOT NULL" })
@Index("idx_blockchain_transactions_artwork_id", ["artworkId"])
@Index("idx_blockchain_transactions_status", ["status"])
@Index("idx_blockchain_transactions_action", ["action"])
export class BlockchainTransaction {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid", nullable: true })
  userId!: string | null;

  @Column({ name: "artwork_id", type: "uuid", nullable: true })
  artworkId!: string | null;

  @Column({ name: "order_id", type: "uuid", nullable: true })
  orderId!: string | null;

  @Column({ name: "chain_id", type: "integer" })
  chainId!: number;

  @Column({ name: "contract_address", type: "varchar", length: 128, nullable: true })
  contractAddress!: string | null;

  @Column({ name: "tx_hash", type: "varchar", length: 128, nullable: true })
  txHash!: string | null;

  @Column({ type: "bigint", nullable: true })
  nonce!: string | null;

  @Column({ type: "text" })
  action!: string;

  @Column({ type: "text" })
  status!: string;

  @Column({ name: "from_address", type: "varchar", length: 128, nullable: true })
  fromAddress!: string | null;

  @Column({ name: "to_address", type: "varchar", length: 128, nullable: true })
  toAddress!: string | null;

  @Column({ name: "request_payload", type: "jsonb", nullable: true })
  requestPayload!: Record<string, unknown> | null;

  @Column({ name: "receipt_payload", type: "jsonb", nullable: true })
  receiptPayload!: Record<string, unknown> | null;

  @Column({ name: "block_number", type: "bigint", nullable: true })
  blockNumber!: string | null;

  @Column({ type: "integer", default: 0 })
  confirmations!: number;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason!: string | null;

  @Column({ name: "submitted_at", type: "timestamptz", nullable: true })
  submittedAt!: Date | null;

  @Column({ name: "confirmed_at", type: "timestamptz", nullable: true })
  confirmedAt!: Date | null;

  @Column({ name: "finalized_at", type: "timestamptz", nullable: true })
  finalizedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
