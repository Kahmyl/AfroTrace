import { Body, Controller, Delete, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { CreateWalletNonceDto } from "../dto/create-wallet-nonce.dto";
import { VerifyWalletSignatureDto } from "../dto/verify-wallet-signature.dto";
import { CreateWalletNonceService } from "../services/create-wallet-nonce.service";
import { UnlinkWalletService } from "../services/unlink-wallet.service";
import { VerifyWalletSignatureService } from "../services/verify-wallet-signature.service";

@Controller("wallets")
@UseGuards(AuthGuard)
export class WalletsController {
  constructor(
    private readonly createWalletNonceService: CreateWalletNonceService,
    private readonly verifyWalletSignatureService: VerifyWalletSignatureService,
    private readonly unlinkWalletService: UnlinkWalletService,
  ) {}

  @Post("nonce")
  createNonce(@CurrentUser() actor: User, @Body() dto: CreateWalletNonceDto) {
    return this.createWalletNonceService.execute(actor, dto);
  }

  @Post("verify")
  verify(@CurrentUser() actor: User, @Body() dto: VerifyWalletSignatureDto) {
    return this.verifyWalletSignatureService.execute(actor, dto);
  }

  @Delete("unlink")
  unlink(@CurrentUser() actor: User) {
    return this.unlinkWalletService.execute(actor);
  }
}
