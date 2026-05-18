import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from "typeorm";

@Entity({ name: "blockchain_events" })
@Index("idx_blockchain_events_contract", ["chainId", "contractAddress"])
@Index("idx_blockchain_events_name", ["eventName"])
@Index("idx_blockchain_events_block", ["blockNumber"])
@Unique("uq_blockchain_events_chain_tx_log", ["chainId", "txHash", "logIndex"])
export class BlockchainEvent {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "chain_id", type: "integer" })
  chainId!: number;

  @Column({ name: "contract_address", type: "varchar", length: 128 })
  contractAddress!: string;

  @Column({ name: "event_name", type: "text" })
  eventName!: string;

  @Column({ name: "tx_hash", type: "varchar", length: 128 })
  txHash!: string;

  @Column({ name: "block_number", type: "bigint" })
  blockNumber!: string;

  @Column({ name: "log_index", type: "integer" })
  logIndex!: number;

  @Column({ type: "jsonb" })
  payload!: Record<string, unknown>;

  @Column({ name: "processed_at", type: "timestamptz", nullable: true })
  processedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
