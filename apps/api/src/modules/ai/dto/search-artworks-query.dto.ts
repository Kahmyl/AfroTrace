import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from "class-validator";
import { ArtworkSort } from "../../artworks/dto/list-artworks-query.dto";

export class SearchArtworksQueryDto {
  @IsString()
  q!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsUUID("4")
  categoryId?: string;

  @IsOptional()
  @IsString()
  culture?: string;

  @IsOptional()
  @IsString()
  originCountry?: string;

  @IsOptional()
  @IsString()
  originRegion?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  priceMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  priceMax?: number;

  @IsOptional()
  @Length(3, 3)
  currency?: string;

  @IsOptional()
  @IsEnum(ArtworkSort)
  sort: ArtworkSort = ArtworkSort.Newest;
}
