import { ForbiddenException, Injectable } from "@nestjs/common";
import { User } from "../../users/entities/user.entity";
import { ArtistProfile } from "../entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../enums/artist-verification-status.enum";
import { ArtistPolicy } from "../policies/artist.policy";
import { ArtistProfileRepository } from "../repositories/artist-profile.repository";

@Injectable()
export class ListPendingArtistProfilesService {
  constructor(private readonly artistRepository: ArtistProfileRepository) {}

  async execute(actor: User): Promise<ArtistProfile[]> {
    if (!ArtistPolicy.canReview(actor)) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can list pending artist profiles." });
    }

    return this.artistRepository.findByVerificationStatus(ArtistVerificationStatus.Pending);
  }
}
