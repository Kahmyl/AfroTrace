import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CreateDiscoveryEventDto } from "../dto/create-discovery-event.dto";
import { DiscoveryEvent } from "../entities/discovery-event.entity";

@Injectable()
export class DiscoveryEventService {
  constructor(@InjectRepository(DiscoveryEvent) private readonly repository: Repository<DiscoveryEvent>) {}

  record(dto: CreateDiscoveryEventDto): Promise<DiscoveryEvent> {
    return this.repository.save(
      this.repository.create({
        userId: null,
        sessionId: dto.sessionId,
        eventType: dto.eventType,
        sourceSurface: dto.sourceSurface,
        queryId: dto.queryId ?? null,
        queryText: dto.queryText ?? null,
        sourceArtworkId: dto.sourceArtworkId ?? null,
        targetArtworkId: dto.targetArtworkId,
        rankPosition: dto.rankPosition ?? null,
        algorithm: dto.algorithm ?? null,
        scoreSnapshot: dto.scoreSnapshot ?? {},
      }),
    );
  }
}
