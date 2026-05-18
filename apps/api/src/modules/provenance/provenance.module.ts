import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Artwork } from "../artworks/entities/artwork.entity";
import { ArtistProfile } from "../artists/entities/artist-profile.entity";
import { ProvenanceController } from "../verification/controllers/provenance.controller";
import { ProvenanceRecord } from "../verification/entities/provenance-record.entity";
import { ProvenanceService } from "../verification/services/provenance.service";

@Module({
  imports: [TypeOrmModule.forFeature([Artwork, ArtistProfile, ProvenanceRecord])],
  controllers: [ProvenanceController],
  providers: [ProvenanceService],
  exports: [ProvenanceService],
})
export class ProvenanceModule {}
