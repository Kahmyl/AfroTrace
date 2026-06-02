import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { rankingAlgorithms } from "@afrotrace/shared-utils";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { ArtworkStatus } from "../../artworks/enums/artwork-status.enum";
import { ArtworkVisibility } from "../../artworks/enums/artwork-visibility.enum";
import { ArtworkRepository } from "../../artworks/repositories/artwork.repository";
import { ArtistProfileRepository } from "../../artists/repositories/artist-profile.repository";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { ArtworkAiMetadata } from "../entities/artwork-ai-metadata.entity";
import { ArtworkRecommendation } from "../entities/artwork-recommendation.entity";

@Injectable()
export class ArtworkAiReadService {
  constructor(
    private readonly artworkRepository: ArtworkRepository,
    private readonly artistProfileRepository: ArtistProfileRepository,
    @InjectRepository(ArtworkAiMetadata) private readonly metadataRepository: Repository<ArtworkAiMetadata>,
    @InjectRepository(ArtworkRecommendation) private readonly recommendationRepository: Repository<ArtworkRecommendation>,
  ) {}

  async getMetadata(actor: User, artworkId: string): Promise<ArtworkAiMetadata | null> {
    const artwork = await this.requireReadableArtwork(actor, artworkId);
    return this.metadataRepository.findOne({ where: { artworkId: artwork.id } });
  }

  async getSimilar(artworkId: string): Promise<Array<Artwork & { recommendationScore?: number; recommendationReason?: string | null }>> {
    const source = await this.artworkRepository.findById(artworkId);
    if (!source || source.status !== ArtworkStatus.Listed || source.visibility !== ArtworkVisibility.Public) {
      throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    }

    const readableRecommendations = await this.findRecommendationsWithFallback(artworkId);

    const items: Array<Artwork & { recommendationScore?: number; recommendationReason?: string | null }> = [];
    for (const recommendation of readableRecommendations) {
      const artwork = await this.artworkRepository.findByIdWithPresentation(recommendation.recommendedArtworkId);
      if (artwork?.status === ArtworkStatus.Listed && artwork.visibility === ArtworkVisibility.Public) {
        items.push(
          Object.assign(artwork, {
            recommendationScore: Number(recommendation.score),
            recommendationReason: recommendation.reason,
          }),
        );
      }
    }

    return items;
  }

  private async findRecommendationsWithFallback(artworkId: string): Promise<ArtworkRecommendation[]> {
    for (const algorithm of [rankingAlgorithms.textImageModelBusinessRerankV1, rankingAlgorithms.textImageBusinessRerankV1, rankingAlgorithms.textImageSimilarityV1]) {
      const recommendations = await this.recommendationRepository.find({
        where: { sourceArtworkId: artworkId, algorithm },
        order: { score: "DESC" },
        take: 12,
      });
      if (recommendations.length) return recommendations;
    }
    return [];
  }

  private async requireReadableArtwork(actor: User, artworkId: string): Promise<Artwork> {
    const artwork = await this.artworkRepository.findById(artworkId);
    if (!artwork) {
      throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    }

    if (actor.role === UserRole.Admin) {
      return artwork;
    }

    if (actor.role === UserRole.Artist) {
      const profile = await this.artistProfileRepository.findByUserId(actor.id);
      if (profile?.id === artwork.artistId) {
        return artwork;
      }
    }

    throw new ForbiddenException({ code: "ARTWORK_AI_METADATA_FORBIDDEN", message: "Only admins and the owning artist can read AI metadata suggestions." });
  }
}
