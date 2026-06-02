import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { Order } from "../../orders/entities/order.entity";
import { OrderItem } from "../../orders/entities/order-item.entity";
import { Payment } from "../../payments/entities/payment.entity";
import { Payout } from "../../payments/entities/payout.entity";
import { RoyaltyEventStatus } from "../enums/royalty-event.enum";

@Entity({ name: "royalty_events" })
@Index("idx_royalty_events_order_id", ["orderId"])
@Index("idx_royalty_events_artwork_id", ["artworkId"])
@Index("idx_royalty_events_artist_id", ["artistId"])
export class RoyaltyEvent {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @Column({ name: "order_item_id", type: "uuid" })
  orderItemId!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "artist_id", type: "uuid" })
  artistId!: string;

  @Column({ name: "payment_id", type: "uuid", nullable: true })
  paymentId!: string | null;

  @Column({ name: "payout_id", type: "uuid", nullable: true })
  payoutId!: string | null;

  @Column({ name: "royalty_bps", type: "integer" })
  royaltyBps!: number;

  @Column({ name: "sale_amount", type: "integer" })
  saleAmount!: number;

  @Column({ name: "royalty_amount", type: "integer" })
  royaltyAmount!: number;

  @Column({ type: "varchar", length: 3 })
  currency!: string;

  @Column({ type: "text", default: RoyaltyEventStatus.Calculated })
  status!: RoyaltyEventStatus;

  @Column({ name: "blockchain_tx_hash", type: "varchar", length: 128, nullable: true })
  blockchainTxHash!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Order, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_id" })
  order!: Order;

  @ManyToOne(() => OrderItem, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "order_item_id" })
  orderItem!: OrderItem;

  @ManyToOne(() => Artwork, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => ArtistProfile, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artist_id" })
  artist!: ArtistProfile;

  @ManyToOne(() => Payment, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payment_id" })
  payment!: Payment | null;

  @ManyToOne(() => Payout, { onDelete: "SET NULL" })
  @JoinColumn({ name: "payout_id" })
  payout!: Payout | null;
}
