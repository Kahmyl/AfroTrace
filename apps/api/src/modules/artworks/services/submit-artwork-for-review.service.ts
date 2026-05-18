import { Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { isAllowedArtworkStatusTransition } from "../constants/artwork-status-transitions.constant";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkMediaRepository } from "../repositories/artwork-media.repository";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class SubmitArtworkForReviewService {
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
      this.artworkRules.requireEditable(actor, artistId, artwork);
      this.artworkRules.requireMedia(await this.artworkMediaRepository.existsForArtwork(artworkId, manager));
      this.artworkRules.requireTransition(isAllowedArtworkStatusTransition(artwork.status, ArtworkStatus.PendingReview));

      artwork.status = ArtworkStatus.PendingReview;
      const savedArtwork = await this.artworkRepository.save(artwork, manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkSubmittedForReview, entityType: "artwork", entityId: artwork.id }, manager);
      await this.eventDispatcher.queue({ name: ArtworkEvents.SubmittedForReview, actorId: actor.id, payload: { artworkId: artwork.id, artistId } }, manager);

      return savedArtwork;
    });
  }
}
