import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { AdminReview } from "../../admin/entities/admin-review.entity";
import { ReviewStatus } from "../../admin/enums/review-status.enum";
import { ReviewableType } from "../../admin/enums/reviewable-type.enum";
import { ArtistProfile } from "../../artists/entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../../artists/enums/artist-verification-status.enum";
import { ArtworkMedia } from "../../artworks/entities/artwork-media.entity";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { ArtworkStatus } from "../../artworks/enums/artwork-status.enum";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { ArtistEvents } from "../../artists/events/artist.events";
import { ArtworkEvents } from "../../artworks/events/artwork.events";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { ArtistVerification } from "../entities/artist-verification.entity";
import { ArtworkDuplicateCheck } from "../entities/artwork-duplicate-check.entity";
import { ArtworkImageHash } from "../entities/artwork-image-hash.entity";
import { ArtworkMetadataValidation } from "../entities/artwork-metadata-validation.entity";
import { ArtworkVerification } from "../entities/artwork-verification.entity";
import { VerificationReviewAction } from "../entities/verification-review-action.entity";
import { ProvenanceService } from "./provenance.service";

type ArtworkApprovalRequirementCode = "artist_verified" | "metadata_complete" | "image_hash_generated" | "duplicate_check_passed";

type ArtworkApprovalRequirement = {
  code: ArtworkApprovalRequirementCode;
  label: string;
  passed: boolean;
  details: string[];
};

type ArtworkApprovalReadiness = {
  metadataValid: boolean;
  imageHashValid: boolean;
  duplicateCheckPassed: boolean;
  artistVerified: boolean;
  score: number;
  canApprove: boolean;
  requirements: ArtworkApprovalRequirement[];
  blockingReasons: string[];
};

@Injectable()
export class VerificationService {
  constructor(
    @InjectRepository(ArtistProfile) private readonly artistRepository: Repository<ArtistProfile>,
    @InjectRepository(Artwork) private readonly artworkRepository: Repository<Artwork>,
    @InjectRepository(ArtworkMedia) private readonly mediaRepository: Repository<ArtworkMedia>,
    @InjectRepository(AdminReview) private readonly adminReviewRepository: Repository<AdminReview>,
    @InjectRepository(ArtistVerification) private readonly artistVerificationRepository: Repository<ArtistVerification>,
    @InjectRepository(ArtworkVerification) private readonly artworkVerificationRepository: Repository<ArtworkVerification>,
    @InjectRepository(ArtworkMetadataValidation) private readonly metadataValidationRepository: Repository<ArtworkMetadataValidation>,
    @InjectRepository(ArtworkImageHash) private readonly imageHashRepository: Repository<ArtworkImageHash>,
    @InjectRepository(ArtworkDuplicateCheck) private readonly duplicateCheckRepository: Repository<ArtworkDuplicateCheck>,
    @InjectRepository(VerificationReviewAction) private readonly reviewActionRepository: Repository<VerificationReviewAction>,
    private readonly transactions: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
    private readonly provenanceService: ProvenanceService,
  ) {}

  async submitArtist(actor: User, artistProfileId: string, evidence: Record<string, unknown> = {}): Promise<ArtistVerification> {
    const profile = await this.requireArtistProfile(artistProfileId);
    if (profile.userId !== actor.id && actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "ARTIST_PROFILE_OWNER_REQUIRED", message: "Only the artist or an admin can submit artist verification." });
    }

    return this.transactions.runInTransaction(async (manager) => {
      const verification = await this.upsertArtistVerification(manager, artistProfileId, {
        status: "submitted",
        submittedAt: new Date(),
        evidence,
        rejectionReason: null,
      });
      profile.verificationStatus = ArtistVerificationStatus.UnderReview;
      await manager.getRepository(ArtistProfile).save(profile);
      return verification;
    });
  }

  async getArtistVerification(actor: User, artistProfileId: string): Promise<ArtistVerification | null> {
    const profile = await this.requireArtistProfile(artistProfileId);
    if (profile.userId !== actor.id && actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "ARTIST_VERIFICATION_ACCESS_DENIED", message: "You cannot view this artist verification." });
    }

    return this.artistVerificationRepository.findOne({ where: { artistProfileId }, order: { createdAt: "DESC" } });
  }

  async decideArtist(actor: User, artistProfileId: string, action: "approve" | "reject" | "request_info", reason?: string, notes?: string): Promise<ArtistVerification> {
    this.requireAdmin(actor);
    const profile = await this.requireArtistProfile(artistProfileId);

    return this.transactions.runInTransaction(async (manager) => {
      const status = action === "approve" ? "verified" : action === "reject" ? "rejected" : "needs_info";
      const verification = await this.upsertArtistVerification(manager, artistProfileId, {
        status,
        reviewedAt: new Date(),
        reviewedBy: actor.id,
        verificationNotes: notes ?? null,
        rejectionReason: action === "approve" ? null : reason ?? null,
      });
      profile.verificationStatus = action === "approve" ? ArtistVerificationStatus.Verified : action === "reject" ? ArtistVerificationStatus.Rejected : ArtistVerificationStatus.UnderReview;
      profile.verifiedAt = action === "approve" ? new Date() : null;
      await manager.getRepository(ArtistProfile).save(profile);
      await this.writeReviewAction(manager, "artist", artistProfileId, `artist_${action}`, actor, notes ?? reason ?? null);
      await this.writeAdminReview(manager, ReviewableType.Artist, artistProfileId, actor, action === "approve" ? ReviewStatus.Approved : action === "reject" ? ReviewStatus.Rejected : ReviewStatus.NeedsChanges, reason ?? null, notes);
      await this.auditLogService.write({ actorId: actor.id, action: action === "approve" ? AuditAction.ArtistVerified : AuditAction.ArtistRejected, entityType: "artist_profile", entityId: artistProfileId }, manager);
      await this.eventDispatcher.queue({ name: action === "approve" ? ArtistEvents.Verified : ArtistEvents.Rejected, actorId: actor.id, payload: { artistProfileId, userId: profile.userId } }, manager);
      return verification;
    });
  }

  async submitArtwork(actor: User, artworkId: string): Promise<ArtworkVerification> {
    const artwork = await this.requireArtwork(artworkId);
    await this.requireArtworkOwnerOrAdmin(actor, artwork);
    return this.transactions.runInTransaction((manager) =>
      this.upsertArtworkVerification(manager, artworkId, {
        status: "submitted",
        submittedAt: new Date(),
        rejectionReason: null,
      }),
    );
  }

  async getArtworkVerification(actor: User, artworkId: string): Promise<Record<string, unknown>> {
    const artwork = await this.requireArtwork(artworkId);
    await this.requireArtworkOwnerOrAdmin(actor, artwork);
    return this.getArtworkVerificationSummary(artworkId);
  }

  async listPendingArtworks(actor: User): Promise<Array<Record<string, unknown>>> {
    this.requireAdmin(actor);
    const rows = await this.artworkVerificationRepository.find({ where: [{ status: "submitted" }, { status: "pending" }, { status: "flagged" }, { status: "needs_changes" }], order: { createdAt: "ASC" } });
    return Promise.all(rows.map((row) => this.getArtworkVerificationSummary(row.artworkId)));
  }

  async decideArtwork(actor: User, artworkId: string, action: "approve" | "reject" | "flag", reason?: string, notes?: string): Promise<ArtworkVerification> {
    this.requireAdmin(actor);
    const artwork = await this.requireArtwork(artworkId);

    return this.transactions.runInTransaction(async (manager) => {
      const summary = await this.computeArtworkChecks(artworkId, manager);
      if (action === "approve" && !summary.canApprove) {
        throw new BadRequestException({ code: "ARTWORK_VERIFICATION_REQUIREMENTS_NOT_MET", message: "Artwork verification requirements are not complete.", details: summary });
      }

      const status = action === "approve" ? "verified" : action === "reject" ? "rejected" : "flagged";
      const verification = await this.upsertArtworkVerification(manager, artworkId, {
        status,
        reviewedAt: new Date(),
        reviewedBy: actor.id,
        verificationScore: summary.score.toFixed(4),
        metadataValid: summary.metadataValid,
        imageHashValid: summary.imageHashValid,
        duplicateCheckPassed: summary.duplicateCheckPassed,
        artistVerified: summary.artistVerified,
        rejectionReason: action === "approve" ? null : reason ?? null,
        adminNotes: notes ?? null,
      });

      if (action === "approve" && artwork.status === ArtworkStatus.PendingReview) {
        artwork.status = ArtworkStatus.Approved;
        await manager.getRepository(Artwork).save(artwork);
      }

      await this.writeReviewAction(manager, "artwork", artworkId, `artwork_${action}`, actor, notes ?? reason ?? null, summary);
      const review = await this.writeAdminReview(manager, ReviewableType.Artwork, artworkId, actor, action === "approve" ? ReviewStatus.Approved : action === "reject" ? ReviewStatus.Rejected : ReviewStatus.NeedsChanges, reason ?? null, notes);
      await this.auditLogService.write({ actorId: actor.id, action: action === "approve" ? AuditAction.ArtworkApproved : AuditAction.ArtworkRejected, entityType: "artwork", entityId: artworkId, metadata: { reviewId: review.id } }, manager);
      await this.eventDispatcher.queue({ name: action === "approve" ? ArtworkEvents.Approved : ArtworkEvents.Rejected, actorId: actor.id, payload: { artworkId, artistId: artwork.artistId, reviewedBy: actor.id, reviewId: review.id, reason } }, manager);
      await this.provenanceService.create({ artworkId, eventType: `artwork_${status}`, actor, eventData: { action, reason: reason ?? null, score: summary.score } }, manager);
      return verification;
    });
  }

  async listImageHashes(actor: User, artworkId: string): Promise<ArtworkImageHash[]> {
    const artwork = await this.requireArtwork(artworkId);
    await this.requireArtworkOwnerOrAdmin(actor, artwork);
    return this.imageHashRepository.find({ where: { artworkId }, order: { createdAt: "DESC" } });
  }

  async enqueueImageHash(actor: User, artworkId: string): Promise<{ queued: true; artworkId: string }> {
    const artwork = await this.requireArtwork(artworkId);
    await this.requireArtworkOwnerOrAdmin(actor, artwork);
    await this.eventDispatcher.queue({ name: ArtworkEvents.MediaAdded, actorId: actor.id, payload: { artworkId, artistId: artwork.artistId, actorId: actor.id } });
    return { queued: true, artworkId };
  }

  async getDuplicateCheck(actor: User, artworkId: string): Promise<ArtworkDuplicateCheck | null> {
    const artwork = await this.requireArtwork(artworkId);
    await this.requireArtworkOwnerOrAdmin(actor, artwork);
    return this.duplicateCheckRepository.findOne({ where: { artworkId } });
  }

  async enqueueDuplicateCheck(actor: User, artworkId: string): Promise<{ queued: true; artworkId: string }> {
    const artwork = await this.requireArtwork(artworkId);
    await this.requireArtworkOwnerOrAdmin(actor, artwork);
    await this.eventDispatcher.queue({ name: ArtworkEvents.SubmittedForReview, actorId: actor.id, payload: { artworkId, artistId: artwork.artistId, actorId: actor.id } });
    return { queued: true, artworkId };
  }

  async reviewDuplicateCheck(actor: User, artworkId: string, action: "clear" | "confirm", notes?: string): Promise<ArtworkDuplicateCheck> {
    this.requireAdmin(actor);
    await this.requireArtwork(artworkId);
    return this.transactions.runInTransaction(async (manager) => {
      const repository = manager.getRepository(ArtworkDuplicateCheck);
      const duplicate = await repository.findOne({ where: { artworkId } });
      if (!duplicate) {
        throw new NotFoundException({ code: "DUPLICATE_CHECK_NOT_FOUND", message: "Duplicate check was not found." });
      }
      duplicate.status = action === "clear" ? "cleared" : "confirmed";
      duplicate.reviewedBy = actor.id;
      duplicate.reviewedAt = new Date();
      const saved = await repository.save(duplicate);
      await this.writeReviewAction(manager, "artwork", artworkId, action === "clear" ? "duplicate_flag_cleared" : "duplicate_confirmed", actor, notes ?? null, { duplicateCheckId: duplicate.id });
      await this.provenanceService.create({ artworkId, eventType: action === "clear" ? "duplicate_flag_cleared" : "duplicate_confirmed", actor, eventData: { duplicateCheckId: duplicate.id, notes: notes ?? null } }, manager);
      return saved;
    });
  }

  private async getArtworkVerificationSummary(artworkId: string): Promise<Record<string, unknown>> {
    const [artwork, verification, metadataValidation, imageHashes, duplicateCheck, provenance] = await Promise.all([
      this.artworkRepository.findOne({ where: { id: artworkId }, relations: { artist: true, media: true } }),
      this.artworkVerificationRepository.findOne({ where: { artworkId } }),
      this.metadataValidationRepository.findOne({ where: { artworkId } }),
      this.imageHashRepository.find({ where: { artworkId }, order: { createdAt: "DESC" } }),
      this.duplicateCheckRepository.findOne({ where: { artworkId } }),
      this.provenanceService.listForArtwork(artworkId),
    ]);
    const checks = await this.computeArtworkChecks(artworkId);
    return { artwork, verification, metadataValidation, imageHashes, duplicateCheck, provenance, checks };
  }

  private async computeArtworkChecks(artworkId: string, manager?: EntityManager): Promise<ArtworkApprovalReadiness> {
    const repo = manager ?? this.artworkRepository.manager;
    const artwork = await repo.getRepository(Artwork).findOne({ where: { id: artworkId }, relations: { artist: true } });
    const metadata = await repo.getRepository(ArtworkMetadataValidation).findOne({ where: { artworkId } });
    const imageHashValid = await repo.getRepository(ArtworkImageHash).exist({ where: { artworkId } });
    const duplicate = await repo.getRepository(ArtworkDuplicateCheck).findOne({ where: { artworkId } });
    return this.buildArtworkApprovalReadiness({ artwork, metadata, imageHashValid, duplicate });
  }

  private buildArtworkApprovalReadiness(input: {
    artwork: Artwork | null;
    metadata: ArtworkMetadataValidation | null;
    imageHashValid: boolean;
    duplicate: ArtworkDuplicateCheck | null;
  }): ArtworkApprovalReadiness {
    const { artwork, metadata, imageHashValid, duplicate } = input;
    const taxonomyPresent = Boolean(artwork?.culture || artwork?.originCountry || artwork?.originRegion || artwork?.materials);
    const categorySatisfied = Boolean(metadata?.categoryValid || taxonomyPresent);
    const blockingValidationErrors = (metadata?.validationErrors ?? []).filter((error) => !(error === "category_missing" && taxonomyPresent));
    const metadataDetails = this.getMetadataBlockingReasons(metadata, categorySatisfied, blockingValidationErrors);
    const metadataValid = Boolean(metadata?.titleValid && metadata.descriptionValid && categorySatisfied && metadata.imageValid && metadata.priceValid && metadata.culturalClaimsReviewed && metadata.aiMetadataReviewed && blockingValidationErrors.length === 0);
    const duplicateCheckPassed = duplicate?.status === "passed" || duplicate?.status === "cleared";
    const artistVerified = artwork?.artist?.verificationStatus === ArtistVerificationStatus.Verified;
    const requirements: ArtworkApprovalRequirement[] = [
      {
        code: "artist_verified",
        label: "Artist verified",
        passed: artistVerified,
        details: artistVerified ? [] : ["Artist profile is not verified."],
      },
      {
        code: "metadata_complete",
        label: "Metadata complete",
        passed: metadataValid,
        details: metadataValid ? [] : metadataDetails,
      },
      {
        code: "image_hash_generated",
        label: "Image hash generated",
        passed: imageHashValid,
        details: imageHashValid ? [] : ["Image hash has not been generated."],
      },
      {
        code: "duplicate_check_passed",
        label: "Duplicate check passed",
        passed: duplicateCheckPassed,
        details: duplicateCheckPassed ? [] : [this.getDuplicateBlockingReason(duplicate)],
      },
    ];
    const canApprove = requirements.every((requirement) => requirement.passed);
    const baseScore = (artistVerified ? 0.25 : 0) + (metadataValid ? 0.2 : 0) + (imageHashValid ? 0.15 : 0) + (duplicateCheckPassed ? 0.2 : 0);
    const blockingReasons = requirements.flatMap((requirement) => (requirement.passed ? [] : requirement.details.length ? requirement.details : [`${requirement.label} is required.`]));
    return {
      metadataValid,
      imageHashValid,
      duplicateCheckPassed,
      artistVerified,
      score: canApprove ? baseScore + 0.2 : baseScore,
      canApprove,
      requirements,
      blockingReasons,
    };
  }

  private getMetadataBlockingReasons(metadata: ArtworkMetadataValidation | null, categorySatisfied: boolean, blockingValidationErrors: string[]): string[] {
    if (!metadata) return ["Metadata validation has not run."];
    const reasons: string[] = [];
    if (!metadata.titleValid) reasons.push("Title is incomplete.");
    if (!metadata.descriptionValid) reasons.push("Description is incomplete.");
    if (!categorySatisfied) reasons.push("Category or taxonomy metadata is missing.");
    if (!metadata.imageValid) reasons.push("Primary image metadata is incomplete.");
    if (!metadata.priceValid) reasons.push("Price metadata is incomplete.");
    if (!metadata.culturalClaimsReviewed) reasons.push("Cultural claims review is incomplete.");
    if (!metadata.aiMetadataReviewed) reasons.push("AI metadata review is incomplete.");
    reasons.push(...blockingValidationErrors.map((error) => `Metadata validation error: ${error.replaceAll("_", " ")}.`));
    return reasons.length ? reasons : ["Metadata is incomplete."];
  }

  private getDuplicateBlockingReason(duplicate: ArtworkDuplicateCheck | null): string {
    if (!duplicate) return "Duplicate check has not run.";
    if (duplicate.status === "confirmed") return "Duplicate check confirmed a duplicate.";
    if (duplicate.status === "flagged") return "Duplicate check is flagged for review.";
    return `Duplicate check is ${duplicate.status}.`;
  }

  private async upsertArtistVerification(manager: EntityManager, artistProfileId: string, data: Partial<ArtistVerification>): Promise<ArtistVerification> {
    const repository = manager.getRepository(ArtistVerification);
    const existing = await repository.findOne({ where: { artistProfileId }, order: { createdAt: "DESC" } });
    return repository.save(repository.create({ ...(existing ?? { artistProfileId }), ...data }));
  }

  private async upsertArtworkVerification(manager: EntityManager, artworkId: string, data: Partial<ArtworkVerification>): Promise<ArtworkVerification> {
    const repository = manager.getRepository(ArtworkVerification);
    const existing = await repository.findOne({ where: { artworkId } });
    return repository.save(repository.create({ ...(existing ?? { artworkId }), ...data }));
  }

  private async writeAdminReview(manager: EntityManager, reviewableType: ReviewableType, reviewableId: string, actor: User, status: ReviewStatus, reason?: string | null, notes?: string): Promise<AdminReview> {
    return manager.getRepository(AdminReview).save(manager.getRepository(AdminReview).create({ reviewableType, reviewableId, reviewedBy: actor.id, status, reason: reason ?? null, notes: notes ? { notes } : null }));
  }

  private async writeReviewAction(manager: EntityManager, entityType: string, entityId: string, action: string, actor: User, notes?: string | null, metadata: Record<string, unknown> = {}): Promise<void> {
    await manager.getRepository(VerificationReviewAction).save(manager.getRepository(VerificationReviewAction).create({ entityType, entityId, action, performedBy: actor.id, notes: notes ?? null, metadata }));
  }

  private requireAdmin(actor: User): void {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can perform verification decisions." });
    }
  }

  private async requireArtistProfile(id: string): Promise<ArtistProfile> {
    const profile = await this.artistRepository.findOne({ where: { id } });
    if (!profile) throw new NotFoundException({ code: "ARTIST_PROFILE_NOT_FOUND", message: "Artist profile was not found." });
    return profile;
  }

  private async requireArtwork(id: string): Promise<Artwork> {
    const artwork = await this.artworkRepository.findOne({ where: { id }, relations: { artist: true } });
    if (!artwork) throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    return artwork;
  }

  private async requireArtworkOwnerOrAdmin(actor: User, artwork: Artwork): Promise<void> {
    if (actor.role === UserRole.Admin) return;
    const profile = await this.artistRepository.findOne({ where: { userId: actor.id } });
    if (!profile || profile.id !== artwork.artistId) {
      throw new ForbiddenException({ code: "ARTWORK_ACCESS_DENIED", message: "You cannot access this artwork verification." });
    }
  }
}
