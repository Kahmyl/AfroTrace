import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";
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
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class RejectArtworkService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly adminReviewRepository: AdminReviewRepository,
    private readonly artworkRules: ArtworkRuleService,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, artworkId: string, reason: string, notes?: Record<string, unknown>): Promise<Artwork> {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can reject artworks." });
    }

    if (!reason?.trim()) {
      throw new BadRequestException({ code: "REJECTION_REASON_REQUIRED", message: "Rejected artworks require a reason." });
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const artwork = this.artworkRules.requireFound(await this.artworkRepository.findForUpdate(artworkId, manager));
      this.artworkRules.requireTransition(isAllowedArtworkStatusTransition(artwork.status, ArtworkStatus.Rejected));

      artwork.status = ArtworkStatus.Rejected;
      const savedArtwork = await this.artworkRepository.save(artwork, manager);
      const review = await this.adminReviewRepository.save(this.adminReviewRepository.create({ reviewableType: ReviewableType.Artwork, reviewableId: artwork.id, reviewedBy: actor.id, status: ReviewStatus.Rejected, reason, notes: notes ?? null }), manager);
      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtworkRejected, entityType: "artwork", entityId: artwork.id, metadata: { reviewId: review.id, reason } }, manager);
      await this.eventDispatcher.queue({ name: AdminReviewEvents.Reviewed, actorId: actor.id, payload: { reviewId: review.id, reviewableType: ReviewableType.Artwork, reviewableId: artwork.id, status: ReviewStatus.Rejected } }, manager);
      await this.eventDispatcher.queue({ name: ArtworkEvents.Rejected, actorId: actor.id, payload: { artworkId: artwork.id, artistId: artwork.artistId, reviewedBy: actor.id, reviewId: review.id, reason } }, manager);

      return savedArtwork;
    });
  }
}
