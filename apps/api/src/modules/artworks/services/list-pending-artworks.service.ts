import { ForbiddenException, Injectable } from "@nestjs/common";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkRepository } from "../repositories/artwork.repository";

@Injectable()
export class ListPendingArtworksService {
  constructor(private readonly artworkRepository: ArtworkRepository) {}

  execute(actor: User): Promise<Artwork[]> {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can list pending artworks." });
    }

    return this.artworkRepository.findPendingReview();
  }
}
