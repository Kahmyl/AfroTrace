import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";

@Entity({ name: "verification_review_actions" })
@Index("idx_verification_review_actions_entity", ["entityType", "entityId"])
@Index("idx_verification_review_actions_action", ["action"])
@Index("idx_verification_review_actions_performed_by", ["performedBy"])
@Index("idx_verification_review_actions_created_at", ["createdAt"])
export class VerificationReviewAction {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "entity_type", type: "text" })
  entityType!: string;

  @Column({ name: "entity_id", type: "uuid" })
  entityId!: string;

  @Column({ type: "text" })
  action!: string;

  @Column({ name: "performed_by", type: "uuid" })
  performedBy!: string;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "performed_by" })
  performer!: User;
}
