import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ArtistProfile } from "../artists/entities/artist-profile.entity";
import { Artwork } from "../artworks/entities/artwork.entity";
import { BuyerBehaviorSummaryEntity } from "./entities/buyer-behavior-summary.entity";
import { ArtistPerformanceSnapshotEntity } from "./entities/artist-performance-snapshot.entity";
import { CategoryDemandSnapshotEntity } from "./entities/category-demand-snapshot.entity";
import { IntelligenceRunEntity } from "./entities/intelligence-run.entity";
import { MarketplaceAnomalySignalEntity } from "./entities/marketplace-anomaly-signal.entity";
import { PricingSuggestionEntity } from "./entities/pricing-suggestion.entity";
import { IntelligenceController } from "./controllers/intelligence.controller";
import { IntelligenceService } from "./services/intelligence.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ArtistProfile,
      Artwork,
      PricingSuggestionEntity,
      CategoryDemandSnapshotEntity,
      ArtistPerformanceSnapshotEntity,
      BuyerBehaviorSummaryEntity,
      MarketplaceAnomalySignalEntity,
      IntelligenceRunEntity,
    ]),
  ],
  controllers: [IntelligenceController],
  providers: [IntelligenceService],
  exports: [IntelligenceService],
})
export class IntelligenceModule {}
