import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "artwork_image_hashes" })
@Index("idx_artwork_image_hashes_artwork_id", ["artworkId"])
@Index("idx_artwork_image_hashes_sha256", ["sha256Hash"])
@Index("idx_artwork_image_hashes_perceptual", ["perceptualHash"])
@Unique("uq_artwork_image_hash", ["artworkId", "imageUrl"])
export class ArtworkImageHash {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "media_id", type: "uuid", nullable: true })
  mediaId!: string | null;

  @Column({ name: "image_url", type: "text" })
  imageUrl!: string;

  @Column({ name: "sha256_hash", type: "text" })
  sha256Hash!: string;

  @Column({ name: "perceptual_hash", type: "text", nullable: true })
  perceptualHash!: string | null;

  @Column({ name: "average_hash", type: "text", nullable: true })
  averageHash!: string | null;

  @Column({ name: "difference_hash", type: "text", nullable: true })
  differenceHash!: string | null;

  @Column({ type: "integer", nullable: true })
  width!: number | null;

  @Column({ type: "integer", nullable: true })
  height!: number | null;

  @Column({ name: "mime_type", type: "text", nullable: true })
  mimeType!: string | null;

  @Column({ name: "file_size_bytes", type: "bigint", nullable: true })
  fileSizeBytes!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;
}
