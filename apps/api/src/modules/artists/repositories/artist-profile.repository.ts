import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { ArtistProfile } from "../entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../enums/artist-verification-status.enum";

@Injectable()
export class ArtistProfileRepository {
  constructor(@InjectRepository(ArtistProfile) private readonly repository: Repository<ArtistProfile>) {}

  findById(id: string, manager?: EntityManager): Promise<ArtistProfile | null> {
    return this.getRepository(manager).findOne({ where: { id } });
  }

  findByUserId(userId: string, manager?: EntityManager): Promise<ArtistProfile | null> {
    return this.getRepository(manager).findOne({ where: { userId } });
  }

  exists(id: string, manager?: EntityManager): Promise<boolean> {
    return this.getRepository(manager).exists({ where: { id } });
  }

  findByVerificationStatus(verificationStatus: ArtistVerificationStatus, manager?: EntityManager): Promise<ArtistProfile[]> {
    return this.getRepository(manager).find({ where: { verificationStatus }, order: { createdAt: "ASC" } });
  }

  create(data: Partial<ArtistProfile>): ArtistProfile {
    return this.repository.create(data);
  }

  save(artist: ArtistProfile, manager?: EntityManager): Promise<ArtistProfile> {
    return this.getRepository(manager).save(artist);
  }

  private getRepository(manager?: EntityManager): Repository<ArtistProfile> {
    return manager ? manager.getRepository(ArtistProfile) : this.repository;
  }
}
