import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";

@Entity({ name: "indexer_cursors" })
@Index("idx_indexer_cursors_contract", ["chainId", "contractAddress"])
@Unique("uq_indexer_cursors_chain_contract_group", ["chainId", "contractAddress", "eventGroup"])
export class IndexerCursor {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "chain_id", type: "integer" })
  chainId!: number;

  @Column({ name: "contract_address", type: "varchar", length: 128 })
  contractAddress!: string;

  @Column({ name: "event_group", type: "text" })
  eventGroup!: string;

  @Column({ name: "last_processed_block", type: "bigint", default: 0 })
  lastProcessedBlock!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
