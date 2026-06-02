import { ArrayNotEmpty, IsArray, IsOptional, IsUUID, Length, ValidateIf } from "class-validator";

export class CreateOrderDto {
  @ValidateIf((dto: CreateOrderDto) => !dto.listingIds?.length)
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID("4", { each: true })
  artworkIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID("4", { each: true })
  listingIds?: string[];

  @Length(3, 3)
  currency!: string;
}
