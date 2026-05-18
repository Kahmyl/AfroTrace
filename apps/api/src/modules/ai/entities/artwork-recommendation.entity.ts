import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";

@Entity({ name: "artwork_recommendations" })
@Index("idx_artwork_recommendations_source", ["sourceArtworkId", "algorithm", "score"])
@Index("idx_artwork_recommendations_recommended", ["recommendedArtworkId"])
@Unique("uq_artwork_recommendation", ["sourceArtworkId", "recommendedArtworkId", "algorithm"])
export class ArtworkRecommendation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "source_artwork_id", type: "uuid" })
  sourceArtworkId!: string;

  @Column({ name: "recommended_artwork_id", type: "uuid" })
  recommendedArtworkId!: string;

  @Column({ type: "numeric", precision: 8, scale: 6 })
  score!: string;

  @Column({ type: "text", nullable: true })
  reason!: string | null;

  @Column({ type: "text", default: "text_image_similarity_v1" })
  algorithm!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "source_artwork_id" })
  sourceArtwork!: Artwork;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "recommended_artwork_id" })
  recommendedArtwork!: Artwork;
}
