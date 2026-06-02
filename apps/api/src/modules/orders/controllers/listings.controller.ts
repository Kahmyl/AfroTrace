import { Controller, Get } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { SaleListing } from "../entities/sale-listing.entity";
import { SaleListingStatus } from "../enums/sale-listing.enum";

@Controller("listings")
export class ListingsController {
  constructor(@InjectRepository(SaleListing) private readonly saleListingRepository: Repository<SaleListing>) {}

  @Get()
  listActive() {
    return this.saleListingRepository.find({
      where: { status: SaleListingStatus.Active },
      relations: { artwork: { artist: true }, seller: true },
      order: { createdAt: "DESC" },
      take: 100,
    });
  }
}
