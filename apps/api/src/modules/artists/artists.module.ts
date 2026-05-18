import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminModule } from "../admin/admin.module";
import { AuditModule } from "../audit/audit.module";
import { ArtistProfile } from "./entities/artist-profile.entity";
import { ArtistProfileRepository } from "./repositories/artist-profile.repository";
import { CreateArtistProfileService } from "./services/create-artist-profile.service";
import { ListPendingArtistProfilesService } from "./services/list-pending-artist-profiles.service";
import { RejectArtistProfileService } from "./services/reject-artist-profile.service";
import { UpdateArtistProfileService } from "./services/update-artist-profile.service";
import { VerifyArtistProfileService } from "./services/verify-artist-profile.service";
import { ArtistsController } from "./controllers/artists.controller";

@Module({
  imports: [TypeOrmModule.forFeature([ArtistProfile]), AuditModule, AdminModule],
  controllers: [ArtistsController],
  providers: [
    ArtistProfileRepository,
    CreateArtistProfileService,
    UpdateArtistProfileService,
    VerifyArtistProfileService,
    RejectArtistProfileService,
    ListPendingArtistProfilesService,
  ],
  exports: [
    TypeOrmModule,
    ArtistProfileRepository,
    CreateArtistProfileService,
    UpdateArtistProfileService,
    VerifyArtistProfileService,
    RejectArtistProfileService,
    ListPendingArtistProfilesService,
  ],
})
export class ArtistsModule {}
