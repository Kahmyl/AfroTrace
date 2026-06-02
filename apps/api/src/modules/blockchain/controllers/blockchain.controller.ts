import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { requireIdempotencyKey } from "../../../common/idempotency/require-idempotency-key";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { CreateMintIntentDto } from "../dto/create-mint-intent.dto";
import { SubmitMintTransactionDto } from "../dto/submit-mint-transaction.dto";
import { BlockchainService } from "../services/blockchain.service";

@Controller("blockchain")
export class BlockchainController {
  constructor(private readonly blockchainService: BlockchainService) {}

  @Post("artworks/:artworkId/mint-intents")
  @UseGuards(AuthGuard)
  createMintIntent(@CurrentUser() actor: User, @Param("artworkId") artworkId: string, @Body() dto: CreateMintIntentDto, @IdempotencyKey() idempotencyKey?: string) {
    requireIdempotencyKey(idempotencyKey);
    return this.blockchainService.createMintIntent(actor, artworkId, dto);
  }

  @Post("artworks/:artworkId/mint")
  @UseGuards(AuthGuard)
  mintArtworkAsPlatform(@CurrentUser() actor: User, @Param("artworkId") artworkId: string, @Body() dto: CreateMintIntentDto, @IdempotencyKey() idempotencyKey?: string) {
    requireIdempotencyKey(idempotencyKey);
    return this.blockchainService.mintArtworkAsPlatform(actor, artworkId, dto);
  }

  @Post("mint-intents/:id/submit-transaction")
  @UseGuards(AuthGuard)
  submitMintTransaction(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: SubmitMintTransactionDto, @IdempotencyKey() idempotencyKey?: string) {
    requireIdempotencyKey(idempotencyKey);
    return this.blockchainService.submitMintTransaction(actor, id, dto.txHash);
  }

  @Get("mint-intents/:id")
  @UseGuards(AuthGuard)
  getMintIntent(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.blockchainService.getMintIntent(actor, id);
  }

  @Get("transactions/:txHash")
  getTransaction(@Param("txHash") txHash: string) {
    return this.blockchainService.getTransaction(txHash);
  }

  @Get("artworks/:artworkId/transactions")
  @UseGuards(AuthGuard)
  getArtworkTransactions(@Param("artworkId") artworkId: string) {
    return this.blockchainService.getArtworkTransactions(artworkId);
  }

  @Get("artworks/:artworkId/on-chain-proof")
  getOnChainProof(@Param("artworkId") artworkId: string) {
    return this.blockchainService.getOnChainProof(artworkId);
  }

  @Get("artworks/:artworkId/ownership")
  getOwnership(@Param("artworkId") artworkId: string) {
    return this.blockchainService.getOwnership(artworkId);
  }
}
