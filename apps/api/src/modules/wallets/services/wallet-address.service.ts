import { BadRequestException, Injectable } from "@nestjs/common";
import { getAddress, isAddress } from "viem";

@Injectable()
export class WalletAddressService {
  normalize(walletAddress: string): string {
    const trimmed = walletAddress.trim();

    if (!isAddress(trimmed)) {
      throw new BadRequestException({
        code: "WALLET_ADDRESS_INVALID",
        message: "Wallet address is invalid.",
      });
    }

    return getAddress(trimmed).toLowerCase();
  }
}
