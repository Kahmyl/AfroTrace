import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "artwork_image_embeddings" })
@Index("idx_artwork_image_embeddings_artwork_id", ["artworkId"])
@Index("idx_artwork_image_embeddings_model", ["model"])
@Unique("uq_artwork_image_embedding_model", ["artworkId", "imageUrl", "model"])
export class ArtworkImageEmbedding {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "image_url", type: "text" })
  imageUrl!: string;

  @Column({ type: "vector" })
  embedding!: number[];

  @Column({ type: "text" })
  model!: string;

  @Column({ name: "source_hash", type: "text" })
  sourceHash!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;
}
