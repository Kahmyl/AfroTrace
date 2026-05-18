import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminReview } from "./entities/admin-review.entity";
import { AdminReviewRepository } from "./repositories/admin-review.repository";

@Module({
  imports: [TypeOrmModule.forFeature([AdminReview])],
  providers: [AdminReviewRepository],
  exports: [TypeOrmModule, AdminReviewRepository],
})
export class AdminModule {}
