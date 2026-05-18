import { Column, CreateDateColumn, Entity, Index, JoinColumn, OneToMany, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { OrderItem } from "../../orders/entities/order-item.entity";
import { User } from "../../users/entities/user.entity";
import { ArtistVerificationStatus } from "../enums/artist-verification-status.enum";

@Entity({ name: "artist_profiles" })
@Index("idx_artist_profiles_verification_status", ["verificationStatus"])
@Index("idx_artist_profiles_country", ["country"])
@Index("idx_artist_profiles_region", ["region"])
export class ArtistProfile {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid", unique: true })
  userId!: string;

  @Column({ name: "display_name", type: "varchar", length: 160 })
  displayName!: string;

  @Column({ type: "text", nullable: true })
  bio!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  country!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  region!: string | null;

  @Column({ type: "varchar", length: 160, nullable: true })
  specialty!: string | null;

  @Column({
    name: "verification_status",
    type: "enum",
    enum: ArtistVerificationStatus,
    enumName: "artist_verification_status",
    default: ArtistVerificationStatus.Pending,
  })
  verificationStatus!: ArtistVerificationStatus;

  @Column({ name: "verified_at", type: "timestamptz", nullable: true })
  verifiedAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @OneToOne(() => User, (user) => user.artistProfile, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @OneToMany(() => Artwork, (artwork) => artwork.artist)
  artworks?: Artwork[];

  @OneToMany(() => OrderItem, (orderItem) => orderItem.artist)
  orderItems?: OrderItem[];
}
