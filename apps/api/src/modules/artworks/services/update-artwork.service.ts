import { Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UpdateArtworkDto } from "../dto/update-artwork.dto";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkCategoryMapRepository } from "../repositories/artwork-category-map.repository";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class UpdateArtworkService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly categoryMapRepository: ArtworkCategoryMapRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, artworkId: string, dto: UpdateArtworkDto): Promise<Artwork> {
    const artistId = await this.artworkRules.requireVerifiedArtist(actor);
    const artwork = this.artworkRules.requireFound(await this.artworkRepository.findById(artworkId));
    this.artworkRules.requireEditable(actor, artistId, artwork);

    if (artwork.status === ArtworkStatus.Rejected) {
      artwork.status = ArtworkStatus.Draft;
    }

    Object.assign(artwork, {
      title: dto.title ?? artwork.title,
      description: dto.description ?? artwork.description,
      story: dto.story ?? artwork.story,
      priceAmount: dto.priceAmount ?? artwork.priceAmount,
      priceCurrency: dto.priceCurrency?.toUpperCase() ?? artwork.priceCurrency,
      originCountry: dto.originCountry ?? artwork.originCountry,
      originRegion: dto.originRegion ?? artwork.originRegion,
      culture: dto.culture ?? artwork.culture,
      materials: dto.materials ?? artwork.materials,
      yearCreated: dto.yearCreated ?? artwork.yearCreated,
      isOriginal: dto.isOriginal ?? artwork.isOriginal,
    });

    const savedArtwork = await this.artworkRepository.save(artwork);

    if (dto.categoryIds) {
      await this.categoryMapRepository.replaceForArtwork(savedArtwork.id, dto.categoryIds);
    }

    await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkCreated, entityType: "artwork", entityId: savedArtwork.id, metadata: { update: true, fields: Object.keys(dto) } });
    await this.eventDispatcher.queue({ name: ArtworkEvents.Created, actorId: actor.id, payload: { artworkId: savedArtwork.id, artistId } });

    return savedArtwork;
  }
}
