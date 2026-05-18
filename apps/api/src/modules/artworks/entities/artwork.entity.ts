import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { OrderItem } from "../../orders/entities/order-item.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkVisibility } from "../enums/artwork-visibility.enum";
import { ArtworkCategoryMap } from "./artwork-category-map.entity";
import { ArtworkMedia } from "./artwork-media.entity";

@Entity({ name: "artworks" })
@Index("idx_artworks_artist_id", ["artistId"])
@Index("idx_artworks_status", ["status"])
@Index("idx_artworks_visibility", ["visibility"])
@Index("idx_artworks_price_amount", ["priceAmount"])
@Index("idx_artworks_price_currency", ["priceCurrency"])
@Index("idx_artworks_origin_country", ["originCountry"])
@Index("idx_artworks_origin_region", ["originRegion"])
@Index("idx_artworks_culture", ["culture"])
@Index("idx_artworks_created_at", ["createdAt"])
export class Artwork {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artist_id", type: "uuid" })
  artistId!: string;

  @Column({ type: "varchar", length: 220 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "text", nullable: true })
  story!: string | null;

  @Column({ name: "price_amount", type: "integer" })
  priceAmount!: number;

  @Column({ name: "price_currency", type: "varchar", length: 3 })
  priceCurrency!: string;

  @Column({ type: "enum", enum: ArtworkStatus, enumName: "artwork_status", default: ArtworkStatus.Draft })
  status!: ArtworkStatus;

  @Column({ name: "origin_country", type: "varchar", length: 100, nullable: true })
  originCountry!: string | null;

  @Column({ name: "origin_region", type: "varchar", length: 100, nullable: true })
  originRegion!: string | null;

  @Column({ type: "varchar", length: 160, nullable: true })
  culture!: string | null;

  @Column({ type: "varchar", length: 240, nullable: true })
  materials!: string | null;

  @Column({ name: "year_created", type: "integer", nullable: true })
  yearCreated!: number | null;

  @Column({ name: "is_original", type: "boolean", default: true })
  isOriginal!: boolean;

  @Column({ type: "enum", enum: ArtworkVisibility, enumName: "artwork_visibility", default: ArtworkVisibility.Private })
  visibility!: ArtworkVisibility;

  @Column({ name: "mint_status", type: "text", default: "not_minted" })
  mintStatus!: string;

  @Column({ name: "provenance_status", type: "text", default: "off_chain" })
  provenanceStatus!: string;

  @Column({ name: "current_owner_wallet_address", type: "varchar", length: 128, nullable: true })
  currentOwnerWalletAddress!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt!: Date | null;

  @ManyToOne(() => ArtistProfile, (artist) => artist.artworks, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "artist_id" })
  artist!: ArtistProfile;

  @OneToMany(() => ArtworkMedia, (media) => media.artwork)
  media?: ArtworkMedia[];

  @OneToMany(() => ArtworkCategoryMap, (categoryMap) => categoryMap.artwork)
  categoryMaps?: ArtworkCategoryMap[];

  @OneToMany(() => OrderItem, (orderItem) => orderItem.artwork)
  orderItems?: OrderItem[];
}
