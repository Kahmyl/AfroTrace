import { randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { User } from "../../users/entities/user.entity";
import { CreateWalletNonceDto } from "../dto/create-wallet-nonce.dto";
import { WalletNonce } from "../entities/wallet-nonce.entity";
import { WalletNonceRepository } from "../repositories/wallet-nonce.repository";
import { WalletAddressService } from "./wallet-address.service";

export type CreateWalletNonceResult = {
  id: string;
  walletAddress: string;
  nonce: string;
  message: string;
  expiresAt: Date;
};

const nonceTtlMs = 10 * 60 * 1000;

@Injectable()
export class CreateWalletNonceService {
  constructor(
    private readonly walletNonceRepository: WalletNonceRepository,
    private readonly walletAddressService: WalletAddressService,
  ) {}

  async execute(actor: User, dto: CreateWalletNonceDto): Promise<CreateWalletNonceResult> {
    const walletAddress = this.walletAddressService.normalize(dto.walletAddress);
    const nonce = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + nonceTtlMs);
    const message = this.createMessage(actor.id, walletAddress, nonce, expiresAt);
    const walletNonce = await this.walletNonceRepository.save(
      this.walletNonceRepository.create({
        userId: actor.id,
        walletAddress,
        nonce,
        message,
        expiresAt,
        usedAt: null,
      }),
    );

    return this.toResult(walletNonce);
  }

  private createMessage(userId: string, walletAddress: string, nonce: string, expiresAt: Date): string {
    return [
      "AfroTrace wallet verification",
      "",
      `User ID: ${userId}`,
      `Wallet: ${walletAddress}`,
      `Nonce: ${nonce}`,
      `Expires At: ${expiresAt.toISOString()}`,
      "",
      "Sign this message to link this wallet to your AfroTrace account. This does not authorize a transaction.",
    ].join("\n");
  }

  private toResult(walletNonce: WalletNonce): CreateWalletNonceResult {
    return {
      id: walletNonce.id,
      walletAddress: walletNonce.walletAddress,
      nonce: walletNonce.nonce,
      message: walletNonce.message,
      expiresAt: walletNonce.expiresAt,
    };
  }
}
