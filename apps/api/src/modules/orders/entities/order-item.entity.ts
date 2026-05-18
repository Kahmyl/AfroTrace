import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { Order } from "./order.entity";

@Entity({ name: "order_items" })
@Index("idx_order_items_order_id", ["orderId"])
@Index("idx_order_items_artwork_id", ["artworkId"])
@Index("idx_order_items_artist_id", ["artistId"])
export class OrderItem {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "artwork_id", type: "uuid", unique: true })
  artworkId!: string;

  @Column({ name: "artist_id", type: "uuid" })
  artistId!: string;

  @Column({ name: "unit_price_amount", type: "integer" })
  unitPriceAmount!: number;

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

  @ManyToOne(() => ArtistProfile, (artist) => artist.orderItems, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artist_id" })
  artist!: ArtistProfile;
}
