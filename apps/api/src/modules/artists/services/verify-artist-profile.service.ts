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
import { ArtistProfile } from "../entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../enums/artist-verification-status.enum";
import { ArtistEvents } from "../events/artist.events";
import { ArtistPolicy } from "../policies/artist.policy";
import { ArtistProfileRepository } from "../repositories/artist-profile.repository";

@Injectable()
export class VerifyArtistProfileService {
  constructor(
    private readonly artistRepository: ArtistProfileRepository,
    private readonly adminReviewRepository: AdminReviewRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, profileId: string, notes?: Record<string, unknown>): Promise<ArtistProfile> {
    if (!ArtistPolicy.canReview(actor)) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can verify artist profiles." });
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const profile = await this.artistRepository.findById(profileId, manager);

      if (!profile) {
        throw new NotFoundException({ code: "ARTIST_PROFILE_NOT_FOUND", message: "Artist profile was not found." });
      }

      if (profile.verificationStatus === ArtistVerificationStatus.Verified) {
        return profile;
      }

      if (profile.verificationStatus === ArtistVerificationStatus.Rejected) {
        throw new BadRequestException({ code: "ARTIST_PROFILE_INVALID_REVIEW_STATE", message: "Rejected artist profiles must be resubmitted before verification." });
      }

      profile.verificationStatus = ArtistVerificationStatus.Verified;
      profile.verifiedAt = new Date();
      const savedProfile = await this.artistRepository.save(profile, manager);
      const review = await this.adminReviewRepository.save(
        this.adminReviewRepository.create({
          reviewableType: ReviewableType.Artist,
          reviewableId: savedProfile.id,
          reviewedBy: actor.id,
          status: ReviewStatus.Approved,
          reason: null,
          notes: notes ?? null,
        }),
        manager,
      );

      await this.auditLogService.write({ actorId: actor.id, action: AuditAction.ArtistVerified, entityType: "artist_profile", entityId: savedProfile.id, metadata: { reviewId: review.id } }, manager);
      await this.eventDispatcher.queue({ name: AdminReviewEvents.Reviewed, actorId: actor.id, payload: { reviewId: review.id, reviewableType: ReviewableType.Artist, reviewableId: savedProfile.id, status: ReviewStatus.Approved } }, manager);
      await this.eventDispatcher.queue({ name: ArtistEvents.Verified, actorId: actor.id, payload: { artistProfileId: savedProfile.id, userId: savedProfile.userId } }, manager);

      return savedProfile;
    });
  }
}
