import { IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from "class-validator";

const discoveryEventTypes = [
  "search_impression",
  "search_click",
  "artwork_detail_view",
  "similar_artwork_impression",
  "similar_artwork_click",
  "add_to_cart",
  "checkout_started",
  "purchase_completed",
  "wishlist_added",
] as const;

export class CreateDiscoveryEventDto {
  @IsString()
  @MaxLength(160)
  sessionId!: string;

  @IsIn(discoveryEventTypes)
  eventType!: string;

  @IsString()
  @MaxLength(80)
  sourceSurface!: string;

  @IsOptional()
  @IsUUID("4")
  queryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  queryText?: string;

  @IsOptional()
  @IsUUID("4")
  sourceArtworkId?: string;

  @IsUUID("4")
  targetArtworkId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  rankPosition?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  algorithm?: string;

  @IsOptional()
  @IsObject()
  scoreSnapshot?: Record<string, unknown>;
}
