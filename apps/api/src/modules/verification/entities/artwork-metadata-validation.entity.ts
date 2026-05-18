import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "artwork_metadata_validations" })
@Index("idx_artwork_metadata_validations_artwork_id", ["artworkId"])
@Index("idx_artwork_metadata_validations_validated_by", ["validatedBy"])
@Unique("uq_artwork_metadata_validation", ["artworkId"])
export class ArtworkMetadataValidation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid" })
  artworkId!: string;

  @Column({ name: "title_valid", type: "boolean", default: false })
  titleValid!: boolean;

  @Column({ name: "description_valid", type: "boolean", default: false })
  descriptionValid!: boolean;

  @Column({ name: "category_valid", type: "boolean", default: false })
  categoryValid!: boolean;

  @Column({ name: "image_valid", type: "boolean", default: false })
  imageValid!: boolean;

  @Column({ name: "price_valid", type: "boolean", default: false })
  priceValid!: boolean;

  @Column({ name: "cultural_claims_reviewed", type: "boolean", default: false })
  culturalClaimsReviewed!: boolean;

  @Column({ name: "ai_metadata_reviewed", type: "boolean", default: false })
  aiMetadataReviewed!: boolean;

  @Column({ name: "validation_errors", type: "jsonb", default: [] })
  validationErrors!: string[];

  @Column({ name: "validated_by", type: "uuid", nullable: true })
  validatedBy!: string | null;

  @Column({ name: "validated_at", type: "timestamptz", nullable: true })
  validatedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "validated_by" })
  validator!: User | null;
}
