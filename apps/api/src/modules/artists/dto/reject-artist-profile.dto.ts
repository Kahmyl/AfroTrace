import { IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class RejectArtistProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @IsOptional()
  notes?: Record<string, unknown>;
}
