import { IsString, MaxLength, MinLength } from "class-validator";

export class VerifyWalletSignatureDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  walletAddress!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(132)
  signature!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  nonce!: string;

  @IsString()
  @MinLength(1)
  message!: string;
}
