import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { isAllowedArtworkStatusTransition } from "../constants/artwork-status-transitions.constant";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class MarkArtworkSoldService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(artworkId: string, orderId: string, buyerId: string, manager: EntityManager): Promise<Artwork> {
    const artwork = this.artworkRules.requireFound(await this.artworkRepository.findForUpdate(artworkId, manager));
    this.artworkRules.requireTransition(isAllowedArtworkStatusTransition(artwork.status, ArtworkStatus.Sold));
    artwork.status = ArtworkStatus.Sold;
    const savedArtwork = await this.artworkRepository.save(artwork, manager);

    await this.auditLogService.write({ actorId: buyerId, action: AuditAction.ArtworkSold, entityType: "artwork", entityId: artwork.id, metadata: { orderId } }, manager);
    await this.eventDispatcher.queue({ name: ArtworkEvents.Sold, actorId: buyerId, payload: { artworkId: artwork.id, artistId: artwork.artistId, orderId, buyerId } }, manager);

    return savedArtwork;
  }
}
