import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { AdminReview } from "../entities/admin-review.entity";

@Injectable()
export class AdminReviewRepository {
  constructor(@InjectRepository(AdminReview) private readonly repository: Repository<AdminReview>) {}

  findById(id: string, manager?: EntityManager): Promise<AdminReview | null> {
    return this.getRepository(manager).findOne({ where: { id } });
  }

  findByReviewable(reviewableType: AdminReview["reviewableType"], reviewableId: string, manager?: EntityManager): Promise<AdminReview[]> {
    return this.getRepository(manager).find({ where: { reviewableType, reviewableId }, order: { createdAt: "DESC" } });
  }

  create(data: Partial<AdminReview>): AdminReview {
    return this.repository.create(data);
  }

  save(review: AdminReview, manager?: EntityManager): Promise<AdminReview> {
    return this.getRepository(manager).save(review);
  }

  private getRepository(manager?: EntityManager): Repository<AdminReview> {
    return manager ? manager.getRepository(AdminReview) : this.repository;
  }
}
