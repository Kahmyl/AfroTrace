import { createPublicClient, createWalletClient, http, keccak256, parseAbiItem, toBytes, type Address, type Chain } from "viem";
import { hardhat, sepolia } from "viem/chains";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";

export const afroTraceArtworkAbi = [
  {
    type: "constructor",
    inputs: [{ name: "admin", type: "address" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "MINTER_ROLE",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },
  {
    type: "function",
    name: "getProvenance",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "creator", type: "address" },
      { name: "metadataHash", type: "bytes32" },
      { name: "royaltyBps", type: "uint96" },
      { name: "mintedAt", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "mintArtwork",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "creator", type: "address" },
      { name: "metadataURI", type: "string" },
      { name: "metadataHash", type: "bytes32" },
      { name: "royaltyBps", type: "uint96" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "ownerOf",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "registerCreator",
    stateMutability: "nonpayable",
    inputs: [{ name: "creator", type: "address" }],
    outputs: [],
  },
  {
    type: "function",
    name: "registeredCreators",
    stateMutability: "view",
    inputs: [{ name: "creator", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "royaltyInfo",
    stateMutability: "view",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "salePrice", type: "uint256" },
    ],
    outputs: [
      { name: "receiver", type: "address" },
      { name: "royaltyAmount", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "tokenURI",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "", type: "string" }],
  },
  {
    type: "function",
    name: "transferFrom",
    stateMutability: "nonpayable",
    inputs: [
      { name: "from", type: "address" },
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "event",
    name: "CreatorRegistered",
    inputs: [{ name: "creator", type: "address", indexed: true }],
  },
  {
    type: "event",
    name: "ArtworkMinted",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "creator", type: "address", indexed: true },
      { name: "owner", type: "address", indexed: true },
      { name: "metadataURI", type: "string", indexed: false },
      { name: "metadataHash", type: "bytes32", indexed: false },
      { name: "royaltyBps", type: "uint96", indexed: false },
    ],
  },
  {
    type: "event",
    name: "MetadataAnchored",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "metadataHash", type: "bytes32", indexed: true },
      { name: "metadataURI", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
] as const;

export const artworkMintedEvent = parseAbiItem(
  "event ArtworkMinted(uint256 indexed tokenId, address indexed creator, address indexed owner, string metadataURI, bytes32 metadataHash, uint96 royaltyBps)",
);
export const metadataAnchoredEvent = parseAbiItem("event MetadataAnchored(uint256 indexed tokenId, bytes32 indexed metadataHash, string metadataURI)");
export const creatorRegisteredEvent = parseAbiItem("event CreatorRegistered(address indexed creator)");
export const transferEvent = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)");
export const afroTraceArtworkEvents = [artworkMintedEvent, metadataAnchoredEvent, creatorRegisteredEvent, transferEvent] as const;

export type AfroTraceContractConfig = {
  address: Address;
  rpcUrl: string;
};

export type AfroTraceChainName = "localhost" | "testnet";

export type AfroTraceChainConfig = {
  name: AfroTraceChainName;
  chainId: number;
  rpcUrl: string;
  deploymentFile: string;
  contractAddress?: Address;
  deployerWalletEnv: "BLOCKCHAIN_PRIVATE_KEY";
  abiPath: "blockchain/abis/AfroTraceArtwork.json";
  confirmations: number;
};

export const afroTraceChains = {
  localhost: {
    name: "localhost",
    chainId: 31337,
    rpcUrl: "http://127.0.0.1:8545",
    deploymentFile: "blockchain/deployments/localhost.json",
    deployerWalletEnv: "BLOCKCHAIN_PRIVATE_KEY",
    abiPath: "blockchain/abis/AfroTraceArtwork.json",
    confirmations: 1,
  },
  testnet: {
    name: "testnet",
    chainId: 11155111,
    rpcUrl: "https://sepolia.infura.io/v3/${INFURA_PROJECT_ID}",
    deploymentFile: "blockchain/deployments/testnet.json",
    deployerWalletEnv: "BLOCKCHAIN_PRIVATE_KEY",
    abiPath: "blockchain/abis/AfroTraceArtwork.json",
    confirmations: 6,
  },
} as const satisfies Record<AfroTraceChainName, AfroTraceChainConfig>;

export const abiGenerationPolicy = {
  source: "blockchain/artifacts/contracts/AfroTraceArtwork.sol/AfroTraceArtwork.json",
  destination: "blockchain/abis/AfroTraceArtwork.json",
  runAfterCompile: true,
} as const;

export function getViemChain(chainId: number): Chain {
  if (chainId === afroTraceChains.localhost.chainId) return hardhat;
  if (chainId === afroTraceChains.testnet.chainId) return sepolia;
  throw new Error(`Unsupported AfroTrace chain id: ${chainId}`);
}

export function createAfroTracePublicClient(input: { chainId: number; rpcUrl: string }) {
  return createPublicClient({
    chain: getViemChain(input.chainId),
    transport: http(input.rpcUrl),
  });
}

export function createAfroTraceWalletClient(input: { chainId: number; rpcUrl: string; privateKey: `0x${string}` }) {
  return createWalletClient({
    account: privateKeyToAccount(input.privateKey),
    chain: getViemChain(input.chainId),
    transport: http(input.rpcUrl),
  });
}

export function accountFromPrivateKey(privateKey: `0x${string}`): PrivateKeyAccount {
  return privateKeyToAccount(privateKey);
}

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalizeJson).join(",")}]`;

  const object = value as Record<string, unknown>;
  return `{${Object.keys(object)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalizeJson(object[key])}`)
    .join(",")}}`;
}

export function hashMetadata(metadata: unknown): `0x${string}` {
  return keccak256(toBytes(canonicalizeJson(metadata)));
}

export function normalizeAddress(address: string): Address {
  return address.toLowerCase() as Address;
}
