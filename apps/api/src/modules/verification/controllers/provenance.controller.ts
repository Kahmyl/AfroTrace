import { Controller, Get, Param } from "@nestjs/common";
import { ProvenanceService } from "../services/provenance.service";

@Controller("artworks/:artworkId/provenance")
export class ProvenanceController {
  constructor(private readonly provenanceService: ProvenanceService) {}

  @Get()
  list(@Param("artworkId") artworkId: string) {
    return this.provenanceService.listForArtwork(artworkId);
  }
}
