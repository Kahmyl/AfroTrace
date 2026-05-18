import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { ArtworkAiReadService } from "../services/artwork-ai-read.service";

@Controller("artworks")
export class ArtworkAiController {
  constructor(private readonly artworkAiReadService: ArtworkAiReadService) {}

  @Get(":id/ai-metadata")
  @UseGuards(AuthGuard)
  getAiMetadata(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.artworkAiReadService.getMetadata(actor, id);
  }

  @Get(":id/similar")
  getSimilar(@Param("id") id: string) {
    return this.artworkAiReadService.getSimilar(id);
  }
}
