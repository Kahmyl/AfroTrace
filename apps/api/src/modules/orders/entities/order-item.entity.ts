import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";
import { Order } from "./order.entity";
import { SaleListing } from "./sale-listing.entity";

@Entity({ name: "order_items" })
@Index("idx_order_items_order_id", ["orderId"])
@Index("idx_order_items_artwork_id", ["artworkId"])
@Index("idx_order_items_artist_id", ["artistId"])
@Index("idx_order_items_listing_id", ["listingId"])
export class OrderItem {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "listing_id", type: "uuid", nullable: true })
  listingId!: string | null;

  @Column({ name: "artist_id", type: "uuid" })
  artistId!: string;

  @Column({ name: "seller_user_id", type: "uuid", nullable: true })
  sellerUserId!: string | null;

  @Column({ name: "listing_type", type: "text", default: "primary" })
  listingType!: string;

  @Column({ name: "unit_price_amount", type: "integer" })
  unitPriceAmount!: number;

  @Column({ name: "platform_fee_amount", type: "integer", default: 0 })
  platformFeeAmount!: number;

  @Column({ name: "royalty_bps", type: "integer", default: 0 })
  royaltyBps!: number;

  @Column({ name: "royalty_amount", type: "integer", default: 0 })
  royaltyAmount!: number;

  @Column({ name: "seller_payout_amount", type: "integer", default: 0 })
  sellerPayoutAmount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: "CASCADE" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => Artwork, (artwork) => artwork.orderItems, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => SaleListing, { onDelete: "SET NULL" })
  @JoinColumn({ name: "listing_id" })
  listing!: SaleListing | null;

  @ManyToOne(() => ArtistProfile, (artist) => artist.orderItems, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artist_id" })
  artist!: ArtistProfile;

  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "seller_user_id" })
  seller!: User | null;
}
