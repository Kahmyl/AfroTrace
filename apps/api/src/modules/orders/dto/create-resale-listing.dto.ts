import { IsInt, IsUUID, Length, Min } from "class-validator";

export class CreateResaleListingDto {
  @IsUUID("4")
  artworkId!: string;

  @IsInt()
  @Min(1)
  priceAmount!: number;

  @Length(3, 3)
  priceCurrency!: string;
}
