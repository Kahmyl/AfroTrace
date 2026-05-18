import { IsInt, IsOptional, Max, Min } from "class-validator";

export class CreateMintIntentDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  chainId?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  royaltyBps?: number;
}
