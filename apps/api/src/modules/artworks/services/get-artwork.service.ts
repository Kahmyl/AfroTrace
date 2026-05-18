import { ForbiddenException, Injectable } from "@nestjs/common";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkVisibility } from "../enums/artwork-visibility.enum";
import { ArtworkRepository } from "../repositories/artwork.repository";
import { ArtworkRuleService } from "./artwork-rule.service";

@Injectable()
export class GetArtworkService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artworkRules: ArtworkRuleService,
  ) {}

  async public(id: string): Promise<Artwork> {
    const artwork = this.artworkRules.requireFound(await this.artworkRepository.findByIdWithPresentation(id));
    if (artwork.status !== ArtworkStatus.Listed || artwork.visibility !== ArtworkVisibility.Public) {
      throw new ForbiddenException({ code: "ARTWORK_NOT_PUBLIC", message: "Artwork is not available publicly." });
    }

    return artwork;
  }

  async forActor(actor: User, id: string, artistProfileId?: string): Promise<Artwork> {
    const artwork = this.artworkRules.requireFound(await this.artworkRepository.findByIdWithPresentation(id));

    if (actor.role === UserRole.Admin || (actor.role === UserRole.Artist && artistProfileId === artwork.artistId)) {
      return artwork;
    }

    if (artwork.status === ArtworkStatus.Listed && artwork.visibility === ArtworkVisibility.Public) {
      return artwork;
    }

    throw new ForbiddenException({ code: "ARTWORK_ACCESS_FORBIDDEN", message: "Actor cannot access this artwork." });
  }
}
