import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { ArtistProfileRepository } from "../../artists/repositories/artist-profile.repository";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { ArtworkMediaInputDto } from "../dto/artwork-media-input.dto";
import { CreateArtworkDto } from "../dto/create-artwork.dto";
import { ListArtworksQueryDto } from "../dto/list-artworks-query.dto";
import { ReviewArtworkDto } from "../../admin/dto/review-artwork.dto";
import { UpdateArtworkDto } from "../dto/update-artwork.dto";
import { AddArtworkMediaService } from "../services/add-artwork-media.service";
import { ApproveArtworkService } from "../services/approve-artwork.service";
import { ArchiveArtworkService } from "../services/archive-artwork.service";
import { CreateArtworkService } from "../services/create-artwork.service";
import { GetArtworkService } from "../services/get-artwork.service";
import { ListArtworkForSaleService } from "../services/list-artwork-for-sale.service";
import { ListArtworkService } from "../services/list-artwork.service";
import { ListPendingArtworksService } from "../services/list-pending-artworks.service";
import { RejectArtworkService } from "../services/reject-artwork.service";
import { SubmitArtworkForReviewService } from "../services/submit-artwork-for-review.service";
import { UpdateArtworkService } from "../services/update-artwork.service";

@Controller("artworks")
export class ArtworksController {
  constructor(
    private readonly createArtworkService: CreateArtworkService,
    private readonly updateArtworkService: UpdateArtworkService,
    private readonly addArtworkMediaService: AddArtworkMediaService,
    private readonly submitArtworkForReviewService: SubmitArtworkForReviewService,
    private readonly approveArtworkService: ApproveArtworkService,
    private readonly rejectArtworkService: RejectArtworkService,
    private readonly listArtworkForSaleService: ListArtworkForSaleService,
    private readonly archiveArtworkService: ArchiveArtworkService,
    private readonly listArtworkService: ListArtworkService,
    private readonly listPendingArtworksService: ListPendingArtworksService,
    private readonly getArtworkService: GetArtworkService,
    private readonly artistRepository: ArtistProfileRepository,
  ) {}

  @Get()
  listPublic(@Query() query: ListArtworksQueryDto) {
    return this.listArtworkService.public(query);
  }

  @Get("me/list")
  @UseGuards(AuthGuard)
  async listForActor(@CurrentUser() actor: User, @Query() query: ListArtworksQueryDto) {
    const profile = actor.role === UserRole.Artist ? await this.artistRepository.findByUserId(actor.id) : null;
    return this.listArtworkService.forActor(actor, query, profile?.id);
  }

  @Get("pending/review")
  @UseGuards(AuthGuard)
  pending(@CurrentUser() actor: User) {
    return this.listPendingArtworksService.execute(actor);
  }

  @Get(":id")
  getPublic(@Param("id") id: string) {
    return this.getArtworkService.public(id);
  }

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() actor: User, @Body() dto: CreateArtworkDto) {
    return this.createArtworkService.execute(actor, dto);
  }

  @Patch(":id")
  @UseGuards(AuthGuard)
  update(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: UpdateArtworkDto) {
    return this.updateArtworkService.execute(actor, id, dto);
  }

  @Post(":id/media")
  @UseGuards(AuthGuard)
  addMedia(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: ArtworkMediaInputDto) {
    return this.addArtworkMediaService.execute(actor, id, dto);
  }

  @Post(":id/submit-review")
  @UseGuards(AuthGuard)
  submit(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.submitArtworkForReviewService.execute(actor, id);
  }

  @Post(":id/approve")
  @UseGuards(AuthGuard)
  approve(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: ReviewArtworkDto) {
    return this.approveArtworkService.execute(actor, id, { notes: dto.reason });
  }

  @Post(":id/reject")
  @UseGuards(AuthGuard)
  reject(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: ReviewArtworkDto) {
    return this.rejectArtworkService.execute(actor, id, dto.reason ?? "", { notes: dto.reason });
  }

  @Post(":id/list")
  @UseGuards(AuthGuard)
  list(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.listArtworkForSaleService.execute(actor, id);
  }

  @Post(":id/archive")
  @UseGuards(AuthGuard)
  archive(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.archiveArtworkService.execute(actor, id);
  }
}
