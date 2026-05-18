import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository, SelectQueryBuilder } from "typeorm";
import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { ArtworkVisibility } from "../enums/artwork-visibility.enum";
import { ArtworkSort, ListArtworksQueryDto } from "../dto/list-artworks-query.dto";

@Injectable()
export class ArtworkRepository {
  constructor(@InjectRepository(Artwork) private readonly repository: Repository<Artwork>) {}

  findById(id: string, manager?: EntityManager): Promise<Artwork | null> {
    return this.getRepository(manager).findOne({ where: { id } });
  }

  findByIdWithPresentation(id: string, manager?: EntityManager): Promise<Artwork | null> {
    return this.baseSearchQuery(manager).where("artwork.id = :id", { id }).orderBy("media.position", "ASC").getOne();
  }

  findByArtist(artistId: string, manager?: EntityManager): Promise<Artwork[]> {
    return this.getRepository(manager).find({ where: { artistId } });
  }

  findPendingReview(manager?: EntityManager): Promise<Artwork[]> {
    return this.getRepository(manager).find({ where: { status: ArtworkStatus.PendingReview }, order: { createdAt: "ASC" } });
  }

  findForUpdate(id: string, manager: EntityManager): Promise<Artwork | null> {
    return manager.getRepository(Artwork).findOne({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  exists(id: string, manager?: EntityManager): Promise<boolean> {
    return this.getRepository(manager).exists({ where: { id } });
  }

  create(data: Partial<Artwork>): Artwork {
    return this.repository.create(data);
  }

  save(artwork: Artwork, manager?: EntityManager): Promise<Artwork> {
    return this.getRepository(manager).save(artwork);
  }

  async searchPublic(query: ListArtworksQueryDto, manager?: EntityManager): Promise<[Artwork[], number]> {
    const builder = this.applyListFilters(this.baseSearchQuery(manager), query)
      .andWhere("artwork.status = :listedStatus", { listedStatus: ArtworkStatus.Listed })
      .andWhere("artwork.visibility = :publicVisibility", { publicVisibility: ArtworkVisibility.Public });

    return this.paginate(builder, query);
  }

  async searchForAdmin(query: ListArtworksQueryDto, manager?: EntityManager): Promise<[Artwork[], number]> {
    return this.paginate(this.applyListFilters(this.baseSearchQuery(manager), query), query);
  }

  async searchForArtist(artistId: string, query: ListArtworksQueryDto, manager?: EntityManager): Promise<[Artwork[], number]> {
    const builder = this.applyListFilters(this.baseSearchQuery(manager), query).andWhere("artwork.artist_id = :artistId", { artistId });

    return this.paginate(builder, query);
  }

  private baseSearchQuery(manager?: EntityManager): SelectQueryBuilder<Artwork> {
    return this.getRepository(manager)
      .createQueryBuilder("artwork")
      .leftJoinAndSelect("artwork.media", "media")
      .leftJoinAndSelect("artwork.categoryMaps", "categoryMap")
      .leftJoinAndSelect("categoryMap.category", "category");
  }

  private applyListFilters(builder: SelectQueryBuilder<Artwork>, query: ListArtworksQueryDto): SelectQueryBuilder<Artwork> {
    if (query.categoryId) {
      builder.andWhere("categoryMap.category_id = :categoryId", { categoryId: query.categoryId });
    }
    if (query.culture) {
      builder.andWhere("artwork.culture ILIKE :culture", { culture: `%${query.culture}%` });
    }
    if (query.originCountry) {
      builder.andWhere("artwork.origin_country = :originCountry", { originCountry: query.originCountry });
    }
    if (query.originRegion) {
      builder.andWhere("artwork.origin_region ILIKE :originRegion", { originRegion: `%${query.originRegion}%` });
    }
    if (query.priceMin) {
      builder.andWhere("artwork.price_amount >= :priceMin", { priceMin: query.priceMin });
    }
    if (query.priceMax) {
      builder.andWhere("artwork.price_amount <= :priceMax", { priceMax: query.priceMax });
    }
    if (query.currency) {
      builder.andWhere("artwork.price_currency = :currency", { currency: query.currency.toUpperCase() });
    }
    if (query.status) {
      builder.andWhere("artwork.status = :status", { status: query.status });
    }
    if (query.q) {
      builder.andWhere("(artwork.title ILIKE :keyword OR artwork.description ILIKE :keyword OR artwork.culture ILIKE :keyword)", { keyword: `%${query.q}%` });
    }

    return builder;
  }

  private paginate(builder: SelectQueryBuilder<Artwork>, query: ListArtworksQueryDto): Promise<[Artwork[], number]> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const orderBy = {
      [ArtworkSort.Newest]: ["artwork.createdAt", "DESC"],
      [ArtworkSort.Oldest]: ["artwork.createdAt", "ASC"],
      [ArtworkSort.PriceLowToHigh]: ["artwork.priceAmount", "ASC"],
      [ArtworkSort.PriceHighToLow]: ["artwork.priceAmount", "DESC"],
    }[query.sort ?? ArtworkSort.Newest] as [string, "ASC" | "DESC"];

    return builder.orderBy(orderBy[0], orderBy[1]).skip((page - 1) * limit).take(limit).getManyAndCount();
  }

  private getRepository(manager?: EntityManager): Repository<Artwork> {
    return manager ? manager.getRepository(Artwork) : this.repository;
  }
}
