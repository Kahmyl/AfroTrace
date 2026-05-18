import { ArrayNotEmpty, IsArray, IsUUID, Length } from "class-validator";

export class CreateOrderDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID("4", { each: true })
  artworkIds!: string[];

  @Length(3, 3)
  currency!: string;
}
