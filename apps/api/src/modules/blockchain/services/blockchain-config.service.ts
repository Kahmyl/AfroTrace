import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { afroTraceChains, normalizeAddress, type AfroTraceChainConfig } from "@afrotrace/blockchain-sdk";

@Injectable()
export class BlockchainConfigService {
  constructor(private readonly config: ConfigService) {}

  getDefaultChain(): AfroTraceChainConfig {
    return afroTraceChains.testnet;
  }

  getSupportedChain(chainId?: number): AfroTraceChainConfig {
    const resolvedChainId = chainId ?? this.getDefaultChain().chainId;
    const chain = Object.values(afroTraceChains).find((candidate) => candidate.chainId === resolvedChainId);
    if (!chain) {
      throw new ServiceUnavailableException({
        code: "BLOCKCHAIN_CHAIN_UNSUPPORTED",
        message: "Requested blockchain network is not supported.",
      });
    }
    return chain;
  }

  getRpcUrl(chainId?: number): string {
    this.getSupportedChain(chainId);
    const rpcUrl = this.config.get<string>("blockchain.rpcUrl");
    if (!rpcUrl) {
      throw new ServiceUnavailableException({
        code: "BLOCKCHAIN_RPC_NOT_CONFIGURED",
        message: "Blockchain RPC URL is not configured.",
      });
    }
    return rpcUrl;
  }

  getContractAddress(chainId?: number): `0x${string}` {
    this.getSupportedChain(chainId);
    const contractAddress = this.config.get<string>("blockchain.contractAddress");
    if (!contractAddress) {
      throw new ServiceUnavailableException({
        code: "BLOCKCHAIN_CONTRACT_NOT_CONFIGURED",
        message: "Artwork NFT contract address is not configured.",
      });
    }
    return normalizeAddress(contractAddress);
  }

  getRequiredConfirmations(chainId?: number): number {
    return this.getSupportedChain(chainId).confirmations;
  }
}
