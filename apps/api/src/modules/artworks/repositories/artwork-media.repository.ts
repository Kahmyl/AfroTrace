import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { ArtworkMedia } from "../entities/artwork-media.entity";

@Injectable()
export class ArtworkMediaRepository {
  constructor(@InjectRepository(ArtworkMedia) private readonly repository: Repository<ArtworkMedia>) {}

  findByArtwork(artworkId: string, manager?: EntityManager): Promise<ArtworkMedia[]> {
    return this.getRepository(manager).find({ where: { artworkId }, order: { position: "ASC" } });
  }

  existsForArtwork(artworkId: string, manager?: EntityManager): Promise<boolean> {
    return this.getRepository(manager).exists({ where: { artworkId } });
  }

  create(data: Partial<ArtworkMedia>): ArtworkMedia {
    return this.repository.create(data);
  }

  save(media: ArtworkMedia, manager?: EntityManager): Promise<ArtworkMedia> {
    return this.getRepository(manager).save(media);
  }

  private getRepository(manager?: EntityManager): Repository<ArtworkMedia> {
    return manager ? manager.getRepository(ArtworkMedia) : this.repository;
  }
}
