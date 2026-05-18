import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { ReviewStatus } from "../../admin/enums/review-status.enum";
import { ReviewableType } from "../../admin/enums/reviewable-type.enum";
import { AdminReviewEvents } from "../../admin/events/admin-review.events";
import { AdminReviewRepository } from "../../admin/repositories/admin-review.repository";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { RejectArtistProfileDto } from "../dto/reject-artist-profile.dto";
import { ArtistProfile } from "../entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../enums/artist-verification-status.enum";
import { ArtistEvents } from "../events/artist.events";
import { ArtistPolicy } from "../policies/artist.policy";
import { ArtistProfileRepository } from "../repositories/artist-profile.repository";

@Injectable()
export class RejectArtistProfileService {
  constructor(
    private readonly artistRepository: ArtistProfileRepository,
    private readonly adminReviewRepository: AdminReviewRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, profileId: string, dto: RejectArtistProfileDto): Promise<ArtistProfile> {
    if (!ArtistPolicy.canReview(actor)) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can reject artist profiles." });
    }

    if (!dto.reason?.trim()) {
      throw new BadRequestException({ code: "REJECTION_REASON_REQUIRED", message: "Rejected artist profiles require a reason." });
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const profile = await this.artistRepository.findById(profileId, manager);

      if (!profile) {
        throw new NotFoundException({ code: "ARTIST_PROFILE_NOT_FOUND", message: "Artist profile was not found." });
      }

      profile.verificationStatus = ArtistVerificationStatus.Rejected;
      profile.verifiedAt = null;
      const savedProfile = await this.artistRepository.save(profile, manager);
      const review = await this.adminReviewRepository.save(
        this.adminReviewRepository.create({
          reviewableType: ReviewableType.Artist,
          reviewableId: savedProfile.id,
          reviewedBy: actor.id,
          status: ReviewStatus.Rejected,
          reason: dto.reason,
          notes: dto.notes ?? null,
        }),
        manager,
      );

      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtistRejected, entityType: "artist_profile", entityId: savedProfile.id, metadata: { reviewId: review.id, reason: dto.reason } }, manager);
      await this.eventDispatcher.queue({ name: AdminReviewEvents.Reviewed, actorId: actor.id, payload: { reviewId: review.id, reviewableType: ReviewableType.Artist, reviewableId: savedProfile.id, status: ReviewStatus.Rejected } }, manager);
      await this.eventDispatcher.queue({ name: ArtistEvents.Rejected, actorId: actor.id, payload: { artistProfileId: savedProfile.id, userId: savedProfile.userId, reason: dto.reason } }, manager);

      return savedProfile;
    });
  }
}
