import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { IntelligenceService } from "../services/intelligence.service";

@Controller("intelligence")
export class IntelligenceController {
  constructor(private readonly intelligenceService: IntelligenceService) {}

  @Get("artists/me/overview")
  @UseGuards(AuthGuard)
  getArtistOverview(@CurrentUser() actor: User) {
    return this.intelligenceService.getArtistOverview(actor);
  }

  @Get("artworks/:id/pricing-suggestion")
  @UseGuards(AuthGuard)
  getPricingSuggestion(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.intelligenceService.getPricingSuggestion(actor, id);
  }

  @Get("marketplace/trending")
  getTrending() {
    return this.intelligenceService.getTrending();
  }

  @Get("marketplace/demand")
  getDemand() {
    return this.intelligenceService.getDemand();
  }

  @Get("admin/health")
  @UseGuards(AuthGuard)
  getAdminHealth(@CurrentUser() actor: User) {
    return this.intelligenceService.getAdminHealth(actor);
  }

  @Get("admin/anomalies")
  @UseGuards(AuthGuard)
  getAdminAnomalies(@CurrentUser() actor: User) {
    return this.intelligenceService.getAdminAnomalies(actor);
  }

  @Post("admin/runs")
  @UseGuards(AuthGuard)
  runRefresh(@CurrentUser() actor: User) {
    return this.intelligenceService.refresh(actor, "manual");
  }
}
