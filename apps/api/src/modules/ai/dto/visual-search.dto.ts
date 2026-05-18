import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, IsUrl, Max, Min } from "class-validator";

export class VisualSearchDto {
  @IsUrl({ require_tld: false })
  imageUrl!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsString()
  culture?: string;

  @IsOptional()
  @IsString()
  originCountry?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  priceMax?: number;
}
