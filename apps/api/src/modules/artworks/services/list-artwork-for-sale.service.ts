import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { isAllowedArtworkStatusTransition } from "../constants/artwork-status-transitions.constant";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkVisibility } from "../enums/artwork-visibility.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkMediaRepository } from "../repositories/artwork-media.repository";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class ListArtworkForSaleService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkMediaRepository: ArtworkMediaRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, artworkId: string): Promise<Artwork> {
    const artistId = await this.artworkRules.requireVerifiedArtist(actor);

    return this.transactionManager.runInTransaction(async (manager) => {
      const artwork = this.artworkRules.requireFound(await this.artworkRepository.findForUpdate(artworkId, manager));
      if (artwork.artistId !== artistId) {
        throw new ForbiddenException({ code: "ARTWORK_OWNER_REQUIRED", message: "Only the owning artist can list this artwork." });
      }
      this.artworkRules.requireTransition(isAllowedArtworkStatusTransition(artwork.status, ArtworkStatus.Listed));
      this.artworkRules.requireMedia(await this.artworkMediaRepository.existsForArtwork(artwork.id, manager));

      artwork.status = ArtworkStatus.Listed;
      artwork.visibility = ArtworkVisibility.Public;
      const savedArtwork = await this.artworkRepository.save(artwork, manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkListed, entityType: "artwork", entityId: artwork.id }, manager);
      await this.eventDispatcher.queue({ name: ArtworkEvents.Listed, actorId: actor.id, payload: { artworkId: artwork.id, artistId, listedAt: new Date() } }, manager);

      return savedArtwork;
    });
  }
}
