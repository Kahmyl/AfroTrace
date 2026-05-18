import { CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Column, Unique } from "typeorm";
import { ArtworkCategory } from "./artwork-category.entity";
import { Artwork } from "./artwork.entity";

@Entity({ name: "artwork_category_map" })
@Index("idx_artwork_category_map_artwork_id", ["artworkId"])
@Index("idx_artwork_category_map_category_id", ["categoryId"])
@Unique("uq_artwork_category_map_artwork_id_category_id", ["artworkId", "categoryId"])
export class ArtworkCategoryMap {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "category_id", type: "uuid" })
  categoryId!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Artwork, (artwork) => artwork.categoryMaps, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => ArtworkCategory, (category) => category.artworkMaps, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "category_id" })
  category!: ArtworkCategory;
}
