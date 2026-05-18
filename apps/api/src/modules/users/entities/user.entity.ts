import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, OneToMany, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";
import { AdminReview } from "../../admin/entities/admin-review.entity";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { Order } from "../../orders/entities/order.entity";
import { UserRole } from "../enums/user-role.enum";
import { UserStatus } from "../enums/user-status.enum";

@Entity({ name: "users" })
@Index("idx_users_role", ["role"])
@Index("idx_users_status", ["status"])
@Index("idx_users_created_at", ["createdAt"])
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "first_name", type: "varchar", length: 100 })
  firstName!: string;

  @Column({ name: "last_name", type: "varchar", length: 100 })
  lastName!: string;

  @Column({ type: "varchar", length: 320, unique: true })
  email!: string;

  @Column({ name: "password_hash", type: "varchar", length: 255 })
  passwordHash!: string;

  @Column({ type: "enum", enum: UserRole, enumName: "user_role" })
  role!: UserRole;

  @Column({ name: "wallet_address", type: "varchar", length: 128, nullable: true, unique: true })
  walletAddress!: string | null;

  @Column({ name: "email_verified_at", type: "timestamptz", nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({ type: "enum", enum: UserStatus, enumName: "user_status", default: UserStatus.PendingVerification })
  status!: UserStatus;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt!: Date | null;

  @OneToOne(() => ArtistProfile, (profile) => profile.user)
  artistProfile?: ArtistProfile;

  @OneToMany(() => Order, (order) => order.buyer)
  orders?: Order[];

  @OneToMany(() => AdminReview, (review) => review.reviewer)
  reviews?: AdminReview[];
}
