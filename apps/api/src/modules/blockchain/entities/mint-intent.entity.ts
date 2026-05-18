import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "mint_intents" })
@Index("idx_mint_intents_artwork_id", ["artworkId"])
@Index("idx_mint_intents_requested_by_user_id", ["requestedByUserId"])
@Index("idx_mint_intents_status", ["status"])
@Index("idx_mint_intents_tx_hash", ["txHash"], { unique: true, where: "tx_hash IS NOT NULL" })
@Index("idx_mint_intents_one_active", ["artworkId", "chainId", "contractAddress"], { unique: true, where: "status IN ('created', 'tx_submitted', 'tx_pending', 'tx_confirmed', 'event_indexed')" })
export class MintIntent {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "requested_by_user_id", type: "uuid" })
  requestedByUserId!: string;

  @Column({ name: "chain_id", type: "integer" })
  chainId!: number;

  @Column({ name: "contract_address", type: "varchar", length: 128 })
  contractAddress!: string;

  @Column({ name: "creator_wallet_address", type: "varchar", length: 128 })
  creatorWalletAddress!: string;

  @Column({ name: "owner_wallet_address", type: "varchar", length: 128 })
  ownerWalletAddress!: string;

  @Column({ name: "metadata_uri", type: "text" })
  metadataUri!: string;

  @Column({ name: "metadata_hash", type: "varchar", length: 66 })
  metadataHash!: `0x${string}`;

  @Column({ name: "royalty_bps", type: "integer" })
  royaltyBps!: number;

  @Column({ type: "text", default: "created" })
  status!: string;

  @Column({ name: "tx_hash", type: "varchar", length: 128, nullable: true })
  txHash!: string | null;

  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "requested_by_user_id" })
  requestedBy!: User;
}
