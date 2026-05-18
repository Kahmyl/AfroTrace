import { Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { ArtworkMediaInputDto } from "../dto/artwork-media-input.dto";
import { ArtworkMedia } from "../entities/artwork-media.entity";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkMediaRepository } from "../repositories/artwork-media.repository";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class AddArtworkMediaService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkMediaRepository: ArtworkMediaRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, artworkId: string, dto: ArtworkMediaInputDto): Promise<ArtworkMedia> {
    const artistId = await this.artworkRules.requireVerifiedArtist(actor);
    const artwork = this.artworkRules.requireFound(await this.artworkRepository.findById(artworkId));
    this.artworkRules.requireEditable(actor, artistId, artwork);

    const media = await this.artworkMediaRepository.save(
      this.artworkMediaRepository.create({
        artworkId,
        cloudinaryPublicId: dto.cloudinaryPublicId,
        secureUrl: dto.secureUrl,
        thumbnailUrl: dto.thumbnailUrl ?? null,
        format: dto.format,
        width: dto.width,
        height: dto.height,
        resourceType: dto.resourceType,
        position: dto.position,
        isPrimary: dto.isPrimary ?? false,
      }),
    );

    await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkMediaAdded, entityType: "artwork", entityId: artworkId, metadata: { mediaId: media.id } });
    await this.eventDispatcher.queue({ name: ArtworkEvents.MediaAdded, actorId: actor.id, payload: { artworkId, mediaId: media.id } });

    return media;
  }
}
