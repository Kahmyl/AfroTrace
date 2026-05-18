import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ArtistVerificationStatus } from "../../artists/enums/artist-verification-status.enum";
import { ArtistProfileRepository } from "../../artists/repositories/artist-profile.repository";
import { User } from "../../users/entities/user.entity";
import { UserStatus } from "../../users/enums/user-status.enum";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkPolicy } from "../policies/artwork.policy";

@Injectable()
export class ArtworkRuleService {
  constructor(private readonly artistRepository: ArtistProfileRepository) {}

  async requireVerifiedArtist(actor: User): Promise<string> {
    if (actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "USER_SUSPENDED", message: "Suspended users cannot manage artworks." });
    }

    const profile = await this.artistRepository.findByUserId(actor.id);

    if (!profile) {
      throw new ForbiddenException({ code: "ARTIST_PROFILE_REQUIRED", message: "Artist profile is required." });
    }

    if (profile.verificationStatus !== ArtistVerificationStatus.Verified) {
      throw new ForbiddenException({ code: "ARTIST_NOT_VERIFIED", message: "Artist profile must be verified before managing marketplace artwork." });
    }

    return profile.id;
  }

  requireEditable(actor: User, artistProfileId: string, artwork: Artwork): void {
    if (!ArtworkPolicy.canEdit({ id: actor.id, role: actor.role, status: actor.status, artistProfileId }, artwork)) {
      throw new ForbiddenException({ code: "ARTWORK_EDIT_NOT_ALLOWED", message: "Only the owning active artist can edit draft or rejected artwork." });
    }
  }

  requireFound(artwork: Artwork | null): Artwork {
    if (!artwork) {
      throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    }

    return artwork;
  }

  requireMedia(hasMedia: boolean): void {
    if (!hasMedia) {
      throw new BadRequestException({ code: "ARTWORK_MEDIA_REQUIRED", message: "Artwork must have at least one media record." });
    }
  }

  requireTransition(allowed: boolean): void {
    if (!allowed) {
      throw new BadRequestException({ code: "ARTWORK_INVALID_STATUS_TRANSITION", message: "Artwork status transition is not allowed." });
    }
  }

  requireNotSold(artwork: Artwork): void {
    if (artwork.status === ArtworkStatus.Sold) {
      throw new BadRequestException({ code: "SOLD_ARTWORK_LOCKED", message: "Sold artwork is terminal and cannot be modified." });
    }
  }
}
