import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength, Min } from "class-validator";

export class ArtworkMediaInputDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  cloudinaryPublicId!: string;

  @IsUrl({ require_protocol: true })
  secureUrl!: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  thumbnailUrl?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  format!: string;

  @IsInt()
  @Min(1)
  width!: number;

  @IsInt()
  @Min(1)
  height!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  resourceType!: string;

  @IsInt()
  @Min(0)
  position!: number;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
