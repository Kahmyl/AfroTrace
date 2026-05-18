import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "artwork_nfts" })
@Index("idx_artwork_nfts_artwork_id", ["artworkId"])
@Index("idx_artwork_nfts_owner", ["currentOwnerWalletAddress"])
@Unique("uq_artwork_nfts_chain_contract_token", ["chainId", "contractAddress", "tokenId"])
@Unique("uq_artwork_nfts_artwork_chain_contract", ["artworkId", "chainId", "contractAddress"])
export class ArtworkNft {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "chain_id", type: "integer" })
  chainId!: number;

  @Column({ name: "contract_address", type: "varchar", length: 128 })
  contractAddress!: string;

  @Column({ name: "token_id", type: "varchar", length: 96, nullable: true })
  tokenId!: string | null;

  @Column({ name: "creator_wallet_address", type: "varchar", length: 128 })
  creatorWalletAddress!: string;

  @Column({ name: "current_owner_wallet_address", type: "varchar", length: 128, nullable: true })
  currentOwnerWalletAddress!: string | null;

  @Column({ name: "metadata_uri", type: "text" })
  metadataUri!: string;

  @Column({ name: "metadata_hash", type: "varchar", length: 66 })
  metadataHash!: string;

  @Column({ name: "royalty_bps", type: "integer", default: 0 })
  royaltyBps!: number;

  @Column({ name: "mint_tx_hash", type: "varchar", length: 128, nullable: true })
  mintTxHash!: string | null;

  @Column({ name: "mint_status", type: "text", default: "not_minted" })
  mintStatus!: string;

  @Column({ name: "minted_at", type: "timestamptz", nullable: true })
  mintedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;
}
