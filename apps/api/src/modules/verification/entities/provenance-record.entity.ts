import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "provenance_records" })
@Index("idx_provenance_records_artwork_id", ["artworkId"])
@Index("idx_provenance_records_event_type", ["eventType"])
@Index("idx_provenance_records_created_at", ["createdAt"])
@Index("idx_provenance_records_record_hash", ["recordHash"])
export class ProvenanceRecord {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "artwork_id", type: "uuid", nullable: true })
  artworkId!: string | null;

  @Column({ name: "artist_profile_id", type: "uuid", nullable: true })
  artistProfileId!: string | null;

  @Column({ name: "event_type", type: "text" })
  eventType!: string;

  @Column({ name: "actor_user_id", type: "uuid", nullable: true })
  actorUserId!: string | null;

  @Column({ name: "actor_role", type: "text", nullable: true })
  actorRole!: string | null;

  @Column({ name: "event_data", type: "jsonb", default: {} })
  eventData!: Record<string, unknown>;

  @Column({ name: "previous_record_hash", type: "text", nullable: true })
  previousRecordHash!: string | null;

  @Column({ name: "record_hash", type: "text" })
  recordHash!: string;

  @Column({ name: "blockchain_tx_hash", type: "text", nullable: true })
  blockchainTxHash!: string | null;

  @Column({ name: "anchored_at", type: "timestamptz", nullable: true })
  anchoredAt!: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "artwork_id" })
  artwork!: Artwork;

  @ManyToOne(() => ArtistProfile, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "artist_profile_id" })
  artistProfile!: ArtistProfile | null;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "actor_user_id" })
  actor!: User | null;
}
