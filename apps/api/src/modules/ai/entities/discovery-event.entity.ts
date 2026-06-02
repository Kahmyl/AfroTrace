import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "discovery_events" })
@Index("idx_discovery_events_session_created", ["sessionId", "createdAt"])
@Index("idx_discovery_events_type_created", ["eventType", "createdAt"])
@Index("idx_discovery_events_target", ["targetArtworkId"])
@Index("idx_discovery_events_query", ["queryId"])
export class DiscoveryEvent {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid", nullable: true })
  userId!: string | null;

  @Column({ name: "session_id", type: "text" })
  sessionId!: string;

  @Column({ name: "event_type", type: "text" })
  eventType!: string;

  @Column({ name: "source_surface", type: "text" })
  sourceSurface!: string;

  @Column({ name: "query_id", type: "uuid", nullable: true })
  queryId!: string | null;

  @Column({ name: "query_text", type: "text", nullable: true })
  queryText!: string | null;

  @Column({ name: "source_artwork_id", type: "uuid", nullable: true })
  sourceArtworkId!: string | null;

  @Column({ name: "target_artwork_id", type: "uuid" })
  targetArtworkId!: string;

  @Column({ name: "rank_position", type: "integer", nullable: true })
  rankPosition!: number | null;

  @Column({ type: "text", nullable: true })
  algorithm!: string | null;

  @Column({ name: "score_snapshot", type: "jsonb", default: {} })
  scoreSnapshot!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "user_id" })
  user!: User | null;

  @ManyToOne(() => Artwork, { onDelete: "CASCADE" })
  @JoinColumn({ name: "target_artwork_id" })
  targetArtwork!: Artwork;

  @ManyToOne(() => Artwork, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "source_artwork_id" })
  sourceArtwork!: Artwork | null;
}
