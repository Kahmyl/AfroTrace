import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminReview } from "../admin/entities/admin-review.entity";
import { ArtistProfile } from "../artists/entities/artist-profile.entity";
import { ArtworkMedia } from "../artworks/entities/artwork-media.entity";
import { Artwork } from "../artworks/entities/artwork.entity";
import { AuditModule } from "../audit/audit.module";
import { ProvenanceModule } from "../provenance/provenance.module";
import { ArtistVerification } from "./entities/artist-verification.entity";
import { ArtworkDuplicateCheck } from "./entities/artwork-duplicate-check.entity";
import { ArtworkImageHash } from "./entities/artwork-image-hash.entity";
import { ArtworkMetadataValidation } from "./entities/artwork-metadata-validation.entity";
import { ArtworkVerification } from "./entities/artwork-verification.entity";
import { VerificationReviewAction } from "./entities/verification-review-action.entity";
import { VerificationController } from "./controllers/verification.controller";
import { VerificationService } from "./services/verification.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ArtistProfile,
      Artwork,
      ArtworkMedia,
      AdminReview,
      ArtistVerification,
      ArtworkVerification,
      ArtworkMetadataValidation,
      ArtworkImageHash,
      ArtworkDuplicateCheck,
      VerificationReviewAction,
    ]),
    AuditModule,
    ProvenanceModule,
  ],
  controllers: [VerificationController],
  providers: [VerificationService],
  exports: [VerificationService],
})
export class VerificationModule {}
