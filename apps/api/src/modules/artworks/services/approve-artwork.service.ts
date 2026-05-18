import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { ReviewStatus } from "../../admin/enums/review-status.enum";
import { ReviewableType } from "../../admin/enums/reviewable-type.enum";
import { AdminReviewEvents } from "../../admin/events/admin-review.events";
import { AdminReviewRepository } from "../../admin/repositories/admin-review.repository";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { isAllowedArtworkStatusTransition } from "../constants/artwork-status-transitions.constant";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkEvents } from "../events/artwork.events";
import { ArtworkMediaRepository } from "../repositories/artwork-media.repository";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class ApproveArtworkService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkMediaRepository: ArtworkMediaRepository,
    private readonly adminReviewRepository: AdminReviewRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, artworkId: string, notes?: Record<string, unknown>): Promise<Artwork> {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can approve artworks." });
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const artwork = this.artworkRules.requireFound(await this.artworkRepository.findForUpdate(artworkId, manager));
      this.artworkRules.requireMedia(await this.artworkMediaRepository.existsForArtwork(artworkId, manager));
      this.artworkRules.requireTransition(isAllowedArtworkStatusTransition(artwork.status, ArtworkStatus.Approved));

      artwork.status = ArtworkStatus.Approved;
      const savedArtwork = await this.artworkRepository.save(artwork, manager);
      const review = await this.adminReviewRepository.save(this.adminReviewRepository.create({ reviewableType: ReviewableType.Artwork, reviewableId: artwork.id, reviewedBy: actor.id, status: ReviewStatus.Approved, notes: notes ?? null, reason: null }), manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkApproved, entityType: "artwork", entityId: artwork.id, metadata: { reviewId: review.id } }, manager);
      await this.eventDispatcher.queue({ name: AdminReviewEvents.Reviewed, actorId: actor.id, payload: { reviewId: review.id, reviewableType: ReviewableType.Artwork, reviewableId: artwork.id, status: ReviewStatus.Approved } }, manager);
      await this.eventDispatcher.queue({ name: ArtworkEvents.Approved, actorId: actor.id, payload: { artworkId: artwork.id, artistId: artwork.artistId, reviewedBy: actor.id, reviewId: review.id } }, manager);

      return savedArtwork;
    });
  }
}
