import { IsString, MaxLength, MinLength } from "class-validator";

export class CreateWalletNonceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  walletAddress!: string;
}
