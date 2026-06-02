import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminModule } from "../admin/admin.module";
import { ArtistsModule } from "../artists/artists.module";
import { AuditModule } from "../audit/audit.module";
import { SaleListing } from "../orders/entities/sale-listing.entity";
import { ArtworkCategoryMap } from "./entities/artwork-category-map.entity";
import { ArtworkCategory } from "./entities/artwork-category.entity";
import { ArtworkMedia } from "./entities/artwork-media.entity";
import { Artwork } from "./entities/artwork.entity";
import { ArtworkCategoryRepository } from "./repositories/artwork-category.repository";
import { ArtworkCategoryMapRepository } from "./repositories/artwork-category-map.repository";
import { ArtworkMediaRepository } from "./repositories/artwork-media.repository";
import { ArtworkRepository } from "./repositories/artwork.repository";
import { AddArtworkMediaService } from "./services/add-artwork-media.service";
import { ApproveArtworkService } from "./services/approve-artwork.service";
import { ArchiveArtworkService } from "./services/archive-artwork.service";
import { ArtworkRuleService } from "./services/artwork-rule.service";
import { CreateArtworkService } from "./services/create-artwork.service";
import { GetArtworkService } from "./services/get-artwork.service";
import { ListArtworkForSaleService } from "./services/list-artwork-for-sale.service";
import { ListArtworkService } from "./services/list-artwork.service";
import { MarkArtworkSoldService } from "./services/mark-artwork-sold.service";
import { ListPendingArtworksService } from "./services/list-pending-artworks.service";
import { RejectArtworkService } from "./services/reject-artwork.service";
import { SubmitArtworkForReviewService } from "./services/submit-artwork-for-review.service";
import { UpdateArtworkService } from "./services/update-artwork.service";
import { ArtworksController } from "./controllers/artworks.controller";

@Module({
  imports: [TypeOrmModule.forFeature([Artwork, ArtworkMedia, ArtworkCategory, ArtworkCategoryMap, SaleListing]), ArtistsModule, AuditModule, AdminModule],
  controllers: [ArtworksController],
  providers: [
    ArtworkRepository,
    ArtworkMediaRepository,
    ArtworkCategoryRepository,
    ArtworkCategoryMapRepository,
    ArtworkRuleService,
    CreateArtworkService,
    UpdateArtworkService,
    AddArtworkMediaService,
    SubmitArtworkForReviewService,
    ApproveArtworkService,
    RejectArtworkService,
    ListArtworkForSaleService,
    ArchiveArtworkService,
    MarkArtworkSoldService,
    ListArtworkService,
    GetArtworkService,
    ListPendingArtworksService,
  ],
  exports: [
    TypeOrmModule,
    ArtworkRepository,
    ArtworkMediaRepository,
    ArtworkCategoryRepository,
    ArtworkCategoryMapRepository,
    MarkArtworkSoldService,
    ListArtworkService,
    GetArtworkService,
  ],
})
export class ArtworksModule {}
