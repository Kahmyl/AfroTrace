import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { InjectRepository } from "@nestjs/typeorm";
import type { Queue } from "bullmq";
import { Repository } from "typeorm";
import { afroTraceArtworkAbi, createAfroTracePublicClient, createAfroTraceWalletClient, normalizeAddress } from "@afrotrace/blockchain-sdk";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { ArtworkStatus } from "../../artworks/enums/artwork-status.enum";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";
import { ArtworkNft } from "../entities/artwork-nft.entity";
import { BlockchainTransaction } from "../entities/blockchain-transaction.entity";
import { MintIntent } from "../entities/mint-intent.entity";
import { BlockchainConfigService } from "./blockchain-config.service";
import { MetadataAnchorService } from "./metadata-anchor.service";

const ACTIVE_MINT_INTENT_STATUSES = ["created", "tx_submitted", "tx_pending", "tx_confirmed", "event_indexed"];
const MINTABLE_ARTWORK_STATUSES = [ArtworkStatus.Approved, ArtworkStatus.Listed];

@Injectable()
export class BlockchainService {
  constructor(
    @InjectRepository(Artwork) private readonly artworkRepository: Repository<Artwork>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(MintIntent) private readonly mintIntentRepository: Repository<MintIntent>,
    @InjectRepository(ArtworkNft) private readonly artworkNftRepository: Repository<ArtworkNft>,
    @InjectRepository(BlockchainTransaction) private readonly blockchainTransactionRepository: Repository<BlockchainTransaction>,
    @InjectQueue("blockchain") private readonly blockchainQueue: Queue,
    private readonly transactionManager: TransactionManagerService,
    private readonly blockchainConfig: BlockchainConfigService,
    private readonly metadataAnchorService: MetadataAnchorService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async createMintIntent(actor: User, artworkId: string, input: { chainId?: number; royaltyBps?: number }) {
    const chain = this.blockchainConfig.getSupportedChain(input.chainId);
    const contractAddress = this.blockchainConfig.getContractAddress(chain.chainId);
    const artwork = await this.artworkRepository
      .createQueryBuilder("artwork")
      .leftJoinAndSelect("artwork.artist", "artist")
      .leftJoinAndSelect("artist.user", "artistUser")
      .leftJoinAndSelect("artwork.media", "media")
      .where("artwork.id = :artworkId", { artworkId })
      .orderBy("media.position", "ASC")
      .getOne();

    if (!artwork) throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    if (!MINTABLE_ARTWORK_STATUSES.includes(artwork.status)) {
      throw new BadRequestException({ code: "ARTWORK_NOT_MINTABLE", message: "Artwork must be approved or listed before minting." });
    }
    if (actor.role !== UserRole.Admin && actor.id !== artwork.artist?.userId) {
      throw new ForbiddenException({ code: "MINT_FORBIDDEN", message: "Only the artwork artist or an admin can create a mint intent." });
    }
    const creatorWalletAddress = artwork.artist?.user?.walletAddress ? normalizeAddress(artwork.artist.user.walletAddress) : null;
    if (!creatorWalletAddress) {
      throw new BadRequestException({ code: "ARTIST_WALLET_REQUIRED", message: "Artist must verify a wallet before minting." });
    }

    const existingNft = await this.artworkNftRepository.findOne({ where: { artworkId: artwork.id, chainId: chain.chainId, contractAddress } });
    if (existingNft?.mintStatus === "minted") {
      throw new BadRequestException({ code: "ARTWORK_ALREADY_MINTED", message: "Artwork is already minted on this chain." });
    }

    const existingIntent = await this.mintIntentRepository
      .createQueryBuilder("mintIntent")
      .where("mintIntent.artwork_id = :artworkId", { artworkId: artwork.id })
      .andWhere("mintIntent.chain_id = :chainId", { chainId: chain.chainId })
      .andWhere("mintIntent.contract_address = :contractAddress", { contractAddress })
      .andWhere("mintIntent.status IN (:...statuses)", { statuses: ACTIVE_MINT_INTENT_STATUSES })
      .getOne();
    if (existingIntent) {
      throw new BadRequestException({ code: "MINT_INTENT_ACTIVE", message: "Artwork already has an active mint intent." });
    }

    const snapshot = this.metadataAnchorService.buildArtworkMetadataSnapshot(artwork, creatorWalletAddress);
    const metadataHash = this.metadataAnchorService.hashMetadata(snapshot);
    const metadataUri = this.metadataAnchorService.buildMetadataUri(snapshot);
    const royaltyBps = input.royaltyBps ?? 500;

    const mintIntent = await this.mintIntentRepository.save(
      this.mintIntentRepository.create({
        artworkId: artwork.id,
        requestedByUserId: actor.id,
        chainId: chain.chainId,
        contractAddress,
        creatorWalletAddress,
        ownerWalletAddress: creatorWalletAddress,
        metadataUri,
        metadataHash,
        royaltyBps,
        status: "created",
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      }),
    );
    await this.auditLogService.write({
      actorId: actor.id,
      action: AuditAction.BlockchainMintIntentCreated,
      entityType: "artwork",
      entityId: artwork.id,
      metadata: { mintIntentId: mintIntent.id, chainId: mintIntent.chainId, contractAddress: mintIntent.contractAddress },
    });

    return {
      id: mintIntent.id,
      mintIntentId: mintIntent.id,
      status: mintIntent.status,
      chainId: mintIntent.chainId,
      contractAddress: mintIntent.contractAddress,
      functionName: "mintArtwork",
      args: [mintIntent.ownerWalletAddress, mintIntent.creatorWalletAddress, mintIntent.metadataUri, mintIntent.metadataHash, mintIntent.royaltyBps],
      metadataHash,
      metadataUri,
      metadataSnapshot: snapshot,
      abi: afroTraceArtworkAbi,
    };
  }

  async mintArtworkAsPlatform(actor: User, artworkId: string, input: { chainId?: number; royaltyBps?: number }) {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only active admins can mint artwork with the platform minter." });
    }

    const mintIntent = await this.getOrCreatePlatformMintIntent(actor, artworkId, input);
    const privateKey = this.blockchainConfig.getMinterPrivateKey();
    const walletClient = createAfroTraceWalletClient({
      chainId: mintIntent.chainId,
      rpcUrl: this.blockchainConfig.getRpcUrl(mintIntent.chainId),
      privateKey,
    });

    const txHash = await walletClient.writeContract({
      address: mintIntent.contractAddress as `0x${string}`,
      abi: afroTraceArtworkAbi,
      functionName: "mintArtwork",
      args: [
        mintIntent.ownerWalletAddress as `0x${string}`,
        mintIntent.creatorWalletAddress as `0x${string}`,
        mintIntent.metadataUri,
        mintIntent.metadataHash as `0x${string}`,
        BigInt(mintIntent.royaltyBps),
      ],
    });

    await this.submitMintTransaction(actor, mintIntent.id, txHash);

    return {
      mintIntentId: mintIntent.id,
      txHash,
      status: "tx_submitted",
      chainId: mintIntent.chainId,
      contractAddress: mintIntent.contractAddress,
    };
  }

  async submitMintTransaction(actor: User, mintIntentId: string, txHash: `0x${string}`) {
    const normalizedTxHash = txHash.toLowerCase() as `0x${string}`;
    const mintIntent = await this.mintIntentRepository.findOne({ where: { id: mintIntentId } });
    if (!mintIntent) throw new NotFoundException({ code: "MINT_INTENT_NOT_FOUND", message: "Mint intent was not found." });
    if (mintIntent.requestedByUserId !== actor.id && actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "MINT_TRANSACTION_FORBIDDEN", message: "You cannot submit this mint transaction." });
    }
    if (mintIntent.status !== "created") {
      throw new BadRequestException({ code: "MINT_INTENT_NOT_AWAITING_TX", message: "Mint intent is not awaiting transaction submission." });
    }

    await this.transactionManager.runInTransaction(async (manager) => {
      await manager.update(MintIntent, mintIntent.id, { txHash: normalizedTxHash, status: "tx_submitted" });
      await manager.insert(BlockchainTransaction, {
        userId: actor.id,
        artworkId: mintIntent.artworkId,
        chainId: mintIntent.chainId,
        contractAddress: mintIntent.contractAddress,
        txHash: normalizedTxHash,
        action: "mint_artwork",
        status: "submitted",
        fromAddress: mintIntent.ownerWalletAddress,
        toAddress: mintIntent.contractAddress,
        requestPayload: {
          mintIntentId: mintIntent.id,
          metadataHash: mintIntent.metadataHash,
          metadataUri: mintIntent.metadataUri,
          royaltyBps: mintIntent.royaltyBps,
        },
        submittedAt: new Date(),
      });
      await this.auditLogService.write(
        {
          actorId: actor.id,
          action: AuditAction.BlockchainMintSubmitted,
          entityType: "artwork",
          entityId: mintIntent.artworkId,
          metadata: { mintIntentId: mintIntent.id, chainId: mintIntent.chainId, txHash: normalizedTxHash },
        },
        manager,
      );
    });

    await this.blockchainQueue.add("track-transaction", {
      txHash: normalizedTxHash,
      chainId: mintIntent.chainId,
      action: "mint_artwork",
    });

    return { status: "submitted", txHash: normalizedTxHash };
  }

  getMintIntent(actor: User, mintIntentId: string) {
    return this.mintIntentRepository.findOne({ where: { id: mintIntentId } }).then((mintIntent) => {
      if (!mintIntent) throw new NotFoundException({ code: "MINT_INTENT_NOT_FOUND", message: "Mint intent was not found." });
      if (mintIntent.requestedByUserId !== actor.id && actor.role !== UserRole.Admin) {
        throw new ForbiddenException({ code: "MINT_INTENT_FORBIDDEN", message: "You cannot access this mint intent." });
      }
      return mintIntent;
    });
  }

  async getTransaction(txHash: string) {
    const transaction = await this.blockchainTransactionRepository.findOne({ where: { txHash: txHash.toLowerCase() } });
    if (!transaction) throw new NotFoundException({ code: "BLOCKCHAIN_TRANSACTION_NOT_FOUND", message: "Blockchain transaction was not found." });
    return transaction;
  }

  async getArtworkTransactions(artworkId: string) {
    return this.blockchainTransactionRepository.find({ where: { artworkId }, order: { createdAt: "DESC" } });
  }

  async getOnChainProof(artworkId: string) {
    const nft = await this.artworkNftRepository.findOne({ where: { artworkId }, order: { createdAt: "DESC" } });
    return { minted: nft?.mintStatus === "minted", nft: nft ?? null };
  }

  async getOwnership(artworkId: string) {
    const nft = await this.artworkNftRepository.findOne({ where: { artworkId }, order: { createdAt: "DESC" } });
    if (!nft) return { minted: false, owner: null, indexedOwner: null, chainOwner: null };
    if (!nft.tokenId) return { minted: false, owner: nft.currentOwnerWalletAddress, indexedOwner: nft.currentOwnerWalletAddress, chainOwner: null };

    const client = createAfroTracePublicClient({ chainId: nft.chainId, rpcUrl: this.blockchainConfig.getRpcUrl(nft.chainId) });
    const chainOwner = await client
      .readContract({
        address: nft.contractAddress as `0x${string}`,
        abi: afroTraceArtworkAbi,
        functionName: "ownerOf",
        args: [BigInt(nft.tokenId)],
      })
      .catch(() => null);

    return {
      minted: nft.mintStatus === "minted",
      owner: chainOwner ? normalizeAddress(chainOwner) : nft.currentOwnerWalletAddress,
      indexedOwner: nft.currentOwnerWalletAddress,
      chainOwner: chainOwner ? normalizeAddress(chainOwner) : null,
    };
  }

  private async getOrCreatePlatformMintIntent(actor: User, artworkId: string, input: { chainId?: number; royaltyBps?: number }) {
    const chain = this.blockchainConfig.getSupportedChain(input.chainId);
    const contractAddress = this.blockchainConfig.getContractAddress(chain.chainId);
    const existingIntent = await this.mintIntentRepository
      .createQueryBuilder("mintIntent")
      .where("mintIntent.artwork_id = :artworkId", { artworkId })
      .andWhere("mintIntent.chain_id = :chainId", { chainId: chain.chainId })
      .andWhere("mintIntent.contract_address = :contractAddress", { contractAddress })
      .andWhere("mintIntent.status IN (:...statuses)", { statuses: ACTIVE_MINT_INTENT_STATUSES })
      .getOne();

    if (existingIntent?.status === "created") return existingIntent;
    if (existingIntent) {
      throw new BadRequestException({ code: "MINT_INTENT_ACTIVE", message: "Artwork already has an active mint transaction." });
    }

    await this.createMintIntent(actor, artworkId, input);
    const createdIntent = await this.mintIntentRepository
      .createQueryBuilder("mintIntent")
      .where("mintIntent.artwork_id = :artworkId", { artworkId })
      .andWhere("mintIntent.chain_id = :chainId", { chainId: chain.chainId })
      .andWhere("mintIntent.contract_address = :contractAddress", { contractAddress })
      .andWhere("mintIntent.status = :status", { status: "created" })
      .orderBy("mintIntent.createdAt", "DESC")
      .getOne();

    if (!createdIntent) {
      throw new BadRequestException({ code: "MINT_INTENT_NOT_CREATED", message: "Mint intent could not be created." });
    }
    return createdIntent;
  }
}
