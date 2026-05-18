import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { isAllowedArtworkStatusTransition } from "../constants/artwork-status-transitions.constant";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkVisibility } from "../enums/artwork-visibility.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class ArchiveArtworkService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, artworkId: string): Promise<Artwork> {
    const artistId = actor.role === UserRole.Artist ? await this.artworkRules.requireVerifiedArtist(actor) : undefined;

    return this.transactionManager.runInTransaction(async (manager) => {
      const artwork = this.artworkRules.requireFound(await this.artworkRepository.findForUpdate(artworkId, manager));
      this.artworkRules.requireNotSold(artwork);

      if (actor.role !== UserRole.Admin && artwork.artistId !== artistId) {
        throw new ForbiddenException({ code: "ARTWORK_ARCHIVE_FORBIDDEN", message: "Only admins or the owning artist can archive artwork." });
      }

      this.artworkRules.requireTransition(isAllowedArtworkStatusTransition(artwork.status, ArtworkStatus.Archived));
      artwork.status = ArtworkStatus.Archived;
      artwork.visibility = ArtworkVisibility.Hidden;
      const savedArtwork = await this.artworkRepository.save(artwork, manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkArchived, entityType: "artwork", entityId: artwork.id }, manager);
      await this.eventDispatcher.queue({ name: ArtworkEvents.Archived, actorId: actor.id, payload: { artworkId: artwork.id, artistId: artwork.artistId } }, manager);

      return savedArtwork;
    });
  }
}
