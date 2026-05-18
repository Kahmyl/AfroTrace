import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { ArtworkCategoryMap } from "../entities/artwork-category-map.entity";

@Injectable()
export class ArtworkCategoryMapRepository {
  constructor(@InjectRepository(ArtworkCategoryMap) private readonly repository: Repository<ArtworkCategoryMap>) {}

  create(data: Partial<ArtworkCategoryMap>): ArtworkCategoryMap {
    return this.repository.create(data);
  }

  save(categoryMap: ArtworkCategoryMap, manager?: EntityManager): Promise<ArtworkCategoryMap> {
    return this.getRepository(manager).save(categoryMap);
  }

  async replaceForArtwork(artworkId: string, categoryIds: string[], manager?: EntityManager): Promise<void> {
    const repository = this.getRepository(manager);
    await repository.delete({ artworkId });
    await repository.save(categoryIds.map((categoryId) => repository.create({ artworkId, categoryId })));
  }

  private getRepository(manager?: EntityManager): Repository<ArtworkCategoryMap> {
    return manager ? manager.getRepository(ArtworkCategoryMap) : this.repository;
  }
}
