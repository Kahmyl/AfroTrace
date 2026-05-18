import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { ReviewStatus } from "../enums/review-status.enum";

export class ReviewArtworkDto {
  @IsEnum(ReviewStatus)
  status!: ReviewStatus.Approved | ReviewStatus.Rejected | ReviewStatus.NeedsChanges;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
