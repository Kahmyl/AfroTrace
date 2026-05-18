import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { CreateArtistProfileDto } from "../dto/create-artist-profile.dto";
import { ArtistProfile } from "../entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../enums/artist-verification-status.enum";
import { ArtistEvents } from "../events/artist.events";
import { ArtistPolicy } from "../policies/artist.policy";
import { ArtistProfileRepository } from "../repositories/artist-profile.repository";

@Injectable()
export class CreateArtistProfileService {
  constructor(
    private readonly artistRepository: ArtistProfileRepository,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, dto: CreateArtistProfileDto): Promise<ArtistProfile> {
    if (!ArtistPolicy.canCreateProfile(actor)) {
      throw new ForbiddenException({
        code: "ARTIST_ROLE_REQUIRED",
        message: "Only active artist users can create artist profiles.",
      });
    }

    if (await this.artistRepository.findByUserId(actor.id)) {
      throw new ConflictException({
        code: "ARTIST_PROFILE_ALREADY_EXISTS",
        message: "This user already has an artist profile.",
      });
    }

    const profile = await this.artistRepository.save(
      this.artistRepository.create({
        userId: actor.id,
        displayName: dto.displayName,
        bio: dto.bio ?? null,
        country: dto.country ?? null,
        region: dto.region ?? null,
        specialty: dto.specialty ?? null,
        verificationStatus: ArtistVerificationStatus.Pending,
      }),
    );

    await this.auditLogService.write({
      actorId: actor.id,
      action: AuditAction.ArtistProfileCreated,
      entityType: "artist_profile",
      entityId: profile.id,
    });
    await this.eventDispatcher.queue({
      name: ArtistEvents.ProfileCreated,
      actorId: actor.id,
      payload: { artistProfileId: profile.id, userId: actor.id },
    });

    return profile;
  }
}
