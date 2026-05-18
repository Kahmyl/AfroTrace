import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { UsersModule } from "../users/users.module";
import { WalletsController } from "./controllers/wallets.controller";
import { WalletNonce } from "./entities/wallet-nonce.entity";
import { WalletNonceRepository } from "./repositories/wallet-nonce.repository";
import { CreateWalletNonceService } from "./services/create-wallet-nonce.service";
import { UnlinkWalletService } from "./services/unlink-wallet.service";
import { VerifyWalletSignatureService } from "./services/verify-wallet-signature.service";
import { WalletAddressService } from "./services/wallet-address.service";

@Module({
  imports: [TypeOrmModule.forFeature([WalletNonce]), UsersModule, AuditModule],
  controllers: [WalletsController],
  providers: [WalletNonceRepository, WalletAddressService, CreateWalletNonceService, VerifyWalletSignatureService, UnlinkWalletService],
  exports: [WalletNonceRepository, WalletAddressService, CreateWalletNonceService, VerifyWalletSignatureService, UnlinkWalletService],
})
export class WalletsModule {}
