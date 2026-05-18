import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { ReviewStatus } from "../enums/review-status.enum";
import { ReviewableType } from "../enums/reviewable-type.enum";

@Entity({ name: "admin_reviews" })
@Index("idx_admin_reviews_reviewable", ["reviewableType", "reviewableId"])
@Index("idx_admin_reviews_reviewed_by", ["reviewedBy"])
@Index("idx_admin_reviews_status", ["status"])
@Index("idx_admin_reviews_created_at", ["createdAt"])
export class AdminReview {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "reviewable_type", type: "enum", enum: ReviewableType, enumName: "reviewable_type" })
  reviewableType!: ReviewableType;

  @Column({ name: "reviewable_id", type: "uuid" })
  reviewableId!: string;

  @Column({ name: "reviewed_by", type: "uuid" })
  reviewedBy!: string;

  @Column({ type: "enum", enum: ReviewStatus, enumName: "review_status", default: ReviewStatus.Pending })
  status!: ReviewStatus;

  @Column({ type: "text", nullable: true })
  reason!: string | null;

  @Column({ type: "jsonb", nullable: true })
  notes!: Record<string, unknown> | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => User, (user) => user.reviews, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "reviewed_by" })
  reviewer!: User;
}
