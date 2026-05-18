import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsISO31661Alpha2, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min, ValidateNested } from "class-validator";
import { ArtworkMediaInputDto } from "./artwork-media-input.dto";

export class UpdateArtworkDto {
  @IsOptional()
  @IsString()
  @MaxLength(220)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  story?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  priceAmount?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  priceCurrency?: string;

  @IsOptional()
  @IsISO31661Alpha2()
  originCountry?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  originRegion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  culture?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  materials?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3000)
  yearCreated?: number;

  @IsOptional()
  @IsBoolean()
  isOriginal?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsUUID("4", { each: true })
  categoryIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => ArtworkMediaInputDto)
  media?: ArtworkMediaInputDto[];
}
