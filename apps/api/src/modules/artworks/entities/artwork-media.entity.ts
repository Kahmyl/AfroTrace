import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Artwork } from "./artwork.entity";

@Entity({ name: "artwork_media" })
@Index("idx_artwork_media_artwork_id", ["artworkId"])
@Index("idx_artwork_media_cloudinary_public_id", ["cloudinaryPublicId"])
@Index("idx_artwork_media_is_primary", ["isPrimary"])
@Unique("uq_artwork_media_artwork_id_position", ["artworkId", "position"])
export class ArtworkMedia {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "cloudinary_public_id", type: "varchar", length: 255 })
  cloudinaryPublicId!: string;

  @Column({ name: "secure_url", type: "text" })
  secureUrl!: string;

  @Column({ name: "thumbnail_url", type: "text", nullable: true })
  thumbnailUrl!: string | null;

  @Column({ type: "varchar", length: 32 })
  format!: string;

  @Column({ type: "integer" })
  width!: number;

  @Column({ type: "integer" })
  height!: number;

  @Column({ name: "resource_type", type: "varchar", length: 32 })
  resourceType!: string;

  @Column({ type: "integer", default: 0 })
  position!: number;

  @Column({ name: "is_primary", type: "boolean", default: false })
  isPrimary!: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, (artwork) => artwork.media, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;
}
