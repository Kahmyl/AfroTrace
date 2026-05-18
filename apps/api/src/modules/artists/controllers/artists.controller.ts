import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { CreateArtistProfileDto } from "../dto/create-artist-profile.dto";
import { RejectArtistProfileDto } from "../dto/reject-artist-profile.dto";
import { UpdateArtistProfileDto } from "../dto/update-artist-profile.dto";
import { CreateArtistProfileService } from "../services/create-artist-profile.service";
import { ListPendingArtistProfilesService } from "../services/list-pending-artist-profiles.service";
import { RejectArtistProfileService } from "../services/reject-artist-profile.service";
import { UpdateArtistProfileService } from "../services/update-artist-profile.service";
import { VerifyArtistProfileService } from "../services/verify-artist-profile.service";
import { ArtistProfileRepository } from "../repositories/artist-profile.repository";

@Controller("artists")
@UseGuards(AuthGuard)
export class ArtistsController {
  constructor(
    private readonly createArtistProfileService: CreateArtistProfileService,
    private readonly updateArtistProfileService: UpdateArtistProfileService,
    private readonly verifyArtistProfileService: VerifyArtistProfileService,
    private readonly rejectArtistProfileService: RejectArtistProfileService,
    private readonly listPendingArtistProfilesService: ListPendingArtistProfilesService,
    private readonly artistProfileRepository: ArtistProfileRepository,
  ) {}

  @Get("profile/me")
  myProfile(@CurrentUser() actor: User) {
    return this.artistProfileRepository.findByUserId(actor.id);
  }

  @Post("profile")
  createProfile(@CurrentUser() actor: User, @Body() dto: CreateArtistProfileDto) {
    return this.createArtistProfileService.execute(actor, dto);
  }

  @Patch("profiles/:id")
  updateProfile(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: UpdateArtistProfileDto) {
    return this.updateArtistProfileService.execute(actor, id, dto);
  }

  @Get("pending")
  pending(@CurrentUser() actor: User) {
    return this.listPendingArtistProfilesService.execute(actor);
  }

  @Post("profiles/:id/verify")
  verify(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verifyArtistProfileService.execute(actor, id);
  }

  @Post("profiles/:id/reject")
  reject(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: RejectArtistProfileDto) {
    return this.rejectArtistProfileService.execute(actor, id, dto);
  }
}
