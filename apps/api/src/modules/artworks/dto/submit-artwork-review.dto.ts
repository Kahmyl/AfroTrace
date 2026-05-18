import { IsOptional, IsString, MaxLength } from "class-validator";

export class SubmitArtworkReviewDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
