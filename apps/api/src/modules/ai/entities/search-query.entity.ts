import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "search_queries" })
@Index("idx_search_queries_user_id", ["userId"])
@Index("idx_search_queries_search_type", ["searchType"])
@Index("idx_search_queries_created_at", ["createdAt"])
export class SearchQuery {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid", nullable: true })
  userId!: string | null;

  @Column({ type: "text", nullable: true })
  query!: string | null;

  @Column({ name: "search_type", type: "text", default: "semantic" })
  searchType!: string;

  @Column({ type: "jsonb", default: {} })
  filters!: Record<string, unknown>;

  @Column({ name: "result_count", type: "integer", default: 0 })
  resultCount!: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: "SET NULL" })
  @JoinColumn({ name: "user_id" })
  user!: User | null;
}
