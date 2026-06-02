import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";
import { SaleListingStatus, SaleListingType } from "../enums/sale-listing.enum";

@Entity({ name: "sale_listings" })
@Index("idx_sale_listings_artwork_id", ["artworkId"])
@Index("idx_sale_listings_seller_user_id", ["sellerUserId"])
@Index("idx_sale_listings_status", ["status"])
@Index("idx_sale_listings_type", ["type"])
export class SaleListing {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "seller_user_id", type: "uuid" })
  sellerUserId!: string;

  @Column({ type: "text" })
  type!: SaleListingType;

  @Column({ type: "text", default: SaleListingStatus.Active })
  status!: SaleListingStatus;

  @Column({ name: "price_amount", type: "integer" })
  priceAmount!: number;

  @Column({ name: "price_currency", type: "varchar", length: 3 })
  priceCurrency!: string;

  @Column({ name: "seller_wallet_address", type: "varchar", length: 128, nullable: true })
  sellerWalletAddress!: string | null;

  @Column({ name: "royalty_bps", type: "integer", default: 0 })
  royaltyBps!: number;

  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "seller_user_id" })
  seller!: User;
}
