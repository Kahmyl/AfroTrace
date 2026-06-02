import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { normalizeAddress } from "@afrotrace/blockchain-sdk";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { ArtworkStatus } from "../../artworks/enums/artwork-status.enum";
import { ArtworkNft } from "../../blockchain/entities/artwork-nft.entity";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { CreateResaleListingDto } from "../dto/create-resale-listing.dto";
import { SaleListing } from "../entities/sale-listing.entity";
import { SaleListingStatus, SaleListingType } from "../enums/sale-listing.enum";

@Injectable()
export class CreateResaleListingService {
  constructor(
    @InjectRepository(Artwork) private readonly artworkRepository: Repository<Artwork>,
    @InjectRepository(ArtworkNft) private readonly artworkNftRepository: Repository<ArtworkNft>,
    @InjectRepository(SaleListing) private readonly saleListingRepository: Repository<SaleListing>,
  ) {}

  async execute(actor: User, dto: CreateResaleListingDto): Promise<SaleListing> {
    if (actor.role !== UserRole.Buyer || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "SELLER_ROLE_REQUIRED", message: "Only active buyers can create resale listings." });
    }
    if (!actor.walletAddress) {
      throw new BadRequestException({ code: "SELLER_WALLET_REQUIRED", message: "Seller must verify a wallet before listing a resale." });
    }

    const artwork = await this.artworkRepository.findOne({ where: { id: dto.artworkId }, relations: { artist: true } });
    if (!artwork) throw new BadRequestException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    if (![ArtworkStatus.Sold, ArtworkStatus.Listed].includes(artwork.status)) {
      throw new BadRequestException({ code: "ARTWORK_NOT_RESALE_ELIGIBLE", message: "Only purchased artwork can be listed for resale." });
    }

    const nft = await this.artworkNftRepository.findOne({ where: { artworkId: artwork.id, mintStatus: "minted" }, order: { createdAt: "DESC" } });
    if (!nft?.currentOwnerWalletAddress) {
      throw new BadRequestException({ code: "MINTED_OWNERSHIP_REQUIRED", message: "Resale requires indexed on-chain ownership." });
    }
    if (normalizeAddress(actor.walletAddress) !== normalizeAddress(nft.currentOwnerWalletAddress)) {
      throw new ForbiddenException({ code: "CHAIN_OWNER_REQUIRED", message: "Seller wallet must match indexed chain owner." });
    }

    const activeListing = await this.saleListingRepository.findOne({ where: { artworkId: artwork.id, status: SaleListingStatus.Active } });
    if (activeListing) {
      throw new BadRequestException({ code: "SALE_LISTING_ACTIVE", message: "Artwork already has an active sale listing." });
    }

    return this.saleListingRepository.save(
      this.saleListingRepository.create({
        artworkId: artwork.id,
        sellerUserId: actor.id,
        type: SaleListingType.Resale,
        status: SaleListingStatus.Active,
        priceAmount: dto.priceAmount,
        priceCurrency: dto.priceCurrency.toUpperCase(),
        sellerWalletAddress: normalizeAddress(actor.walletAddress),
        royaltyBps: nft.royaltyBps,
      }),
    );
  }
}
