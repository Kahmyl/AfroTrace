import { ForbiddenException, Injectable } from "@nestjs/common";
import type { PaginatedResponse } from "../../../common/http/pagination.interface";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { ListArtworksQueryDto } from "../dto/list-artworks-query.dto";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkRepository } from "../repositories/artwork.repository";

@Injectable()
export class ListArtworkService {
  constructor(private readonly artworkRepository: ArtworkRepository) {}

  async public(query: ListArtworksQueryDto): Promise<PaginatedResponse<Artwork>> {
    const [items, totalItems] = await this.artworkRepository.searchPublic(query);
    return this.toPaginatedResponse(items, totalItems, query);
  }

  async forActor(actor: User, query: ListArtworksQueryDto, artistProfileId?: string): Promise<PaginatedResponse<Artwork>> {
    if (actor.role === UserRole.Admin) {
      const [items, totalItems] = await this.artworkRepository.searchForAdmin(query);
      return this.toPaginatedResponse(items, totalItems, query);
    }

    if (actor.role === UserRole.Artist && artistProfileId) {
      const [items, totalItems] = await this.artworkRepository.searchForArtist(artistProfileId, query);
      return this.toPaginatedResponse(items, totalItems, query);
    }

    throw new ForbiddenException({ code: "ARTWORK_LIST_FORBIDDEN", message: "Actor cannot access this artwork listing scope." });
  }

  private toPaginatedResponse(items: Artwork[], totalItems: number, query: ListArtworksQueryDto): PaginatedResponse<Artwork> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const totalPages = Math.ceil(totalItems / limit);

    return {
      items,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
