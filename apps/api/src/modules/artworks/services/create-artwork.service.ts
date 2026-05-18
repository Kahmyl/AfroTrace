import { Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { CreateArtworkDto } from "../dto/create-artwork.dto";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkVisibility } from "../enums/artwork-visibility.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkCategoryMapRepository } from "../repositories/artwork-category-map.repository";
import { ArtworkMediaRepository } from "../repositories/artwork-media.repository";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class CreateArtworkService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkMediaRepository: ArtworkMediaRepository,
    private readonly categoryMapRepository: ArtworkCategoryMapRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, dto: CreateArtworkDto): Promise<Artwork> {
    const artistId = await this.artworkRules.requireVerifiedArtist(actor);

    return this.transactionManager.runInTransaction(async (manager) => {
      const artwork = await this.artworkRepository.save(
        this.artworkRepository.create({
          artistId,
          title: dto.title,
          description: dto.description ?? null,
          story: dto.story ?? null,
          priceAmount: dto.priceAmount,
          priceCurrency: dto.priceCurrency.toUpperCase(),
          status: ArtworkStatus.Draft,
          originCountry: dto.originCountry ?? null,
          originRegion: dto.originRegion ?? null,
          culture: dto.culture ?? null,
          materials: dto.materials ?? null,
          yearCreated: dto.yearCreated ?? null,
          isOriginal: dto.isOriginal ?? true,
          visibility: ArtworkVisibility.Private,
        }),
        manager,
      );

      for (const media of dto.media ?? []) {
        await this.artworkMediaRepository.save(
          this.artworkMediaRepository.create({
            artworkId: artwork.id,
            cloudinaryPublicId: media.cloudinaryPublicId,
            secureUrl: media.secureUrl,
            thumbnailUrl: media.thumbnailUrl ?? null,
            format: media.format,
            width: media.width,
            height: media.height,
            resourceType: media.resourceType,
            position: media.position,
            isPrimary: media.isPrimary ?? media.position === 0,
          }),
          manager,
        );
      }

      if (dto.categoryIds?.length) {
        await this.categoryMapRepository.replaceForArtwork(artwork.id, dto.categoryIds, manager);
      }

      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkCreated, entityType: "artwork", entityId: artwork.id }, manager);
      await this.eventDispatcher.queue({ name: ArtworkEvents.Created, actorId: actor.id, payload: { artworkId: artwork.id, artistId } }, manager);

      return artwork;
    });
  }
}
