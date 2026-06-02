import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { CreateResaleListingDto } from "../dto/create-resale-listing.dto";
import { SaleListing } from "../entities/sale-listing.entity";
import { CreateResaleListingService } from "../services/create-resale-listing.service";

@Controller("resales")
@UseGuards(AuthGuard)
export class ResalesController {
  constructor(
    private readonly createResaleListingService: CreateResaleListingService,
    @InjectRepository(SaleListing) private readonly saleListingRepository: Repository<SaleListing>,
  ) {}

  @Post()
  create(@CurrentUser() actor: User, @Body() dto: CreateResaleListingDto) {
    return this.createResaleListingService.execute(actor, dto);
  }

  @Get("me")
  listMine(@CurrentUser() actor: User) {
    return this.saleListingRepository.find({ where: { sellerUserId: actor.id }, relations: { artwork: true }, order: { createdAt: "DESC" } });
  }
}
