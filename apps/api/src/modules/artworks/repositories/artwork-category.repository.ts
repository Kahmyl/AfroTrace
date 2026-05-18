import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { ArtworkCategory } from "../entities/artwork-category.entity";

@Injectable()
export class ArtworkCategoryRepository {
  constructor(@InjectRepository(ArtworkCategory) private readonly repository: Repository<ArtworkCategory>) {}

  findBySlug(slug: string, manager?: EntityManager): Promise<ArtworkCategory | null> {
    return this.getRepository(manager).findOne({ where: { slug } });
  }

  findActive(manager?: EntityManager): Promise<ArtworkCategory[]> {
    return this.getRepository(manager).find({ where: { isActive: true }, order: { name: "ASC" } });
  }

  private getRepository(manager?: EntityManager): Repository<ArtworkCategory> {
    return manager ? manager.getRepository(ArtworkCategory) : this.repository;
  }
}
