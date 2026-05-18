import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UpdateArtistProfileDto } from "../dto/update-artist-profile.dto";
import { ArtistProfile } from "../entities/artist-profile.entity";
import { ArtistEvents } from "../events/artist.events";
import { ArtistPolicy } from "../policies/artist.policy";
import { ArtistProfileRepository } from "../repositories/artist-profile.repository";

@Injectable()
export class UpdateArtistProfileService {
  constructor(
    private readonly artistRepository: ArtistProfileRepository,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, profileId: string, dto: UpdateArtistProfileDto): Promise<ArtistProfile> {
    const profile = await this.artistRepository.findById(profileId);

    if (!profile) {
      throw new NotFoundException({ code: "ARTIST_PROFILE_NOT_FOUND", message: "Artist profile was not found." });
    }

    if (!ArtistPolicy.canUpdateOwnProfile(actor, profile.userId)) {
      throw new ForbiddenException({ code: "ARTIST_PROFILE_OWNER_REQUIRED", message: "Only the profile owner can update this artist profile." });
    }

    Object.assign(profile, {
      displayName: dto.displayName ?? profile.displayName,
      bio: dto.bio ?? profile.bio,
      country: dto.country ?? profile.country,
      region: dto.region ?? profile.region,
      specialty: dto.specialty ?? profile.specialty,
    });

    const savedProfile = await this.artistRepository.save(profile);
    await this.auditLogService.write({
      actorId: actor.id,
      action: AuditAction.ArtistProfileUpdated,
      entityType: "artist_profile",
      entityId: savedProfile.id,
      metadata: { fields: Object.keys(dto) },
    });
    await this.eventDispatcher.queue({
      name: ArtistEvents.ProfileUpdated,
      actorId: actor.id,
      payload: { artistProfileId: savedProfile.id, userId: actor.id },
    });

    return savedProfile;
  }
}
