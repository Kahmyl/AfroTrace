import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afroTraceChains, normalizeAddress, type AfroTraceChainConfig } from "@afrotrace/blockchain-sdk";

@Injectable()
export class BlockchainConfigService {
  constructor(private readonly config: ConfigService) {}

  getDefaultChain(): AfroTraceChainConfig {
    const configuredChainId = this.config.get<number>("blockchain.chainId");
    if (configuredChainId) return this.getSupportedChain(configuredChainId);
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
    const chain = this.getSupportedChain(chainId);
    const contractAddress = this.config.get<string>("blockchain.contractAddress");
    const deploymentAddress = this.getDeploymentAddress(chain);
    const resolvedAddress = contractAddress || deploymentAddress;
    if (!resolvedAddress) {
      throw new ServiceUnavailableException({
        code: "BLOCKCHAIN_CONTRACT_NOT_CONFIGURED",
        message: "Artwork NFT contract address is not configured.",
      });
    }
    return normalizeAddress(resolvedAddress);
  }

  getRequiredConfirmations(chainId?: number): number {
    return this.getSupportedChain(chainId).confirmations;
  }

  getMinterPrivateKey(): `0x${string}` {
    const privateKey = this.config.get<string>("blockchain.privateKey");
    if (!privateKey) {
      throw new ServiceUnavailableException({
        code: "BLOCKCHAIN_MINTER_NOT_CONFIGURED",
        message: "Platform minter wallet is not configured.",
      });
    }
    if (!/^0x[a-fA-F0-9]{64}$/.test(privateKey)) {
      throw new ServiceUnavailableException({
        code: "BLOCKCHAIN_MINTER_INVALID",
        message: "Platform minter wallet configuration is invalid.",
      });
    }
    return privateKey.toLowerCase() as `0x${string}`;
  }

  private getDeploymentAddress(chain: AfroTraceChainConfig): string | null {
    const deploymentPath = this.resolveDeploymentPath(chain.deploymentFile);
    if (!deploymentPath) return null;

    const deployment = JSON.parse(readFileSync(deploymentPath, "utf8")) as { address?: string };
    return deployment.address ?? null;
  }

  private resolveDeploymentPath(deploymentFile: string): string | null {
    const candidates = [
      resolve(process.cwd(), deploymentFile),
      resolve(process.cwd(), "..", deploymentFile),
      resolve(process.cwd(), "..", "..", deploymentFile),
    ];
    return candidates.find((candidate) => existsSync(candidate)) ?? null;
  }
}
