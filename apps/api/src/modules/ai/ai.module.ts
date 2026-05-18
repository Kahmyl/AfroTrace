import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ArtistsModule } from "../artists/artists.module";
import { ArtworksModule } from "../artworks/artworks.module";
import { AiServiceClient } from "./clients/ai-service.client";
import { ArtworkAiController } from "./controllers/artwork-ai.controller";
import { SearchController } from "./controllers/search.controller";
import { AiProcessingJob } from "./entities/ai-processing-job.entity";
import { ArtworkAiMetadata } from "./entities/artwork-ai-metadata.entity";
import { ArtworkImageEmbedding } from "./entities/artwork-image-embedding.entity";
import { ArtworkRecommendation } from "./entities/artwork-recommendation.entity";
import { ArtworkTextEmbedding } from "./entities/artwork-text-embedding.entity";
import { SearchQuery } from "./entities/search-query.entity";
import { ArtworkAiReadService } from "./services/artwork-ai-read.service";
import { SearchArtworksService } from "./services/search-artworks.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([ArtworkTextEmbedding, ArtworkImageEmbedding, ArtworkAiMetadata, ArtworkRecommendation, SearchQuery, AiProcessingJob]),
    ArtworksModule,
    ArtistsModule,
  ],
  controllers: [SearchController, ArtworkAiController],
  providers: [AiServiceClient, SearchArtworksService, ArtworkAiReadService],
  exports: [ArtworkAiReadService],
})
export class AiModule {}
