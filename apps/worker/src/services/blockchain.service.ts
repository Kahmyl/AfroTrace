import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectQueue } from "@nestjs/bullmq";
import type { Job, Queue } from "bullmq";
import { Pool, type PoolClient } from "pg";
import { decodeEventLog, type Log } from "viem";
import { afroTraceArtworkEvents, afroTraceChains, createAfroTracePublicClient, normalizeAddress } from "@afrotrace/blockchain-sdk";

type BlockchainJobData = {
  txHash?: `0x${string}`;
  chainId?: number;
  action?: string;
  blockNumber?: number;
  fromBlock?: number;
  toBlock?: number;
};

@Injectable()
export class BlockchainWorkerService implements OnModuleDestroy {
  private readonly logger = new Logger(BlockchainWorkerService.name);
  private readonly pool: Pool;

  constructor(
    private readonly config: ConfigService,
    @InjectQueue("blockchain") private readonly blockchainQueue: Queue,
  ) {
    this.pool = new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") });
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  async process(job: Job<BlockchainJobData>) {
    if (job.name === "track-transaction") return this.trackTransaction(job);
    if (job.name === "sync-transaction-events") return this.syncTransactionEvents(job);
    if (job.name === "index-contract-events") return this.indexContractEvents(job);
    if (job.name === "reconcile-mint-intent") return this.reconcileMintIntent(job);
    return { processed: false, jobName: job.name };
  }

  async trackTransaction(job: Job<BlockchainJobData>) {
    const txHash = this.requireTxHash(job);
    const chainId = this.requireChainId(job);
    const client = this.publicClient(chainId);
    const receipt = await client.getTransactionReceipt({ hash: txHash }).catch(() => null);

    if (!receipt) {
      await this.pool.query(`UPDATE blockchain_transactions SET status = 'pending', updated_at = now() WHERE tx_hash = $1 AND status IN ('submitted', 'pending')`, [txHash]);
      throw new Error("Transaction still pending");
    }

    const receiptPayload = this.stringifyJson({
      transactionHash: receipt.transactionHash,
      status: receipt.status,
      blockNumber: receipt.blockNumber,
      from: receipt.from,
      to: receipt.to,
      gasUsed: receipt.gasUsed,
      effectiveGasPrice: receipt.effectiveGasPrice,
    });

    if (receipt.status === "reverted") {
      await this.pool.query(
        `
          UPDATE blockchain_transactions
          SET status = 'reverted', receipt_payload = $2::jsonb, block_number = $3, failure_reason = 'Transaction reverted', updated_at = now()
          WHERE tx_hash = $1
        `,
        [txHash, receiptPayload, receipt.blockNumber.toString()],
      );
      await this.failMintIntent(txHash, "reverted");
      return { status: "reverted", txHash };
    }

    const currentBlock = await client.getBlockNumber();
    const confirmations = Number(currentBlock - receipt.blockNumber + 1n);
    const requiredConfirmations = chainId === afroTraceChains.localhost.chainId ? afroTraceChains.localhost.confirmations : afroTraceChains.testnet.confirmations;
    const finalized = confirmations >= requiredConfirmations;
    await this.pool.query(
      `
        UPDATE blockchain_transactions
        SET status = $2, receipt_payload = $3::jsonb, block_number = $4, confirmations = $5,
            confirmed_at = COALESCE(confirmed_at, now()), finalized_at = CASE WHEN $2 = 'finalized' THEN COALESCE(finalized_at, now()) ELSE finalized_at END,
            updated_at = now()
        WHERE tx_hash = $1
      `,
      [txHash, finalized ? "finalized" : "confirmed", receiptPayload, receipt.blockNumber.toString(), confirmations],
    );
    await this.pool.query(`UPDATE mint_intents SET status = $2, updated_at = now() WHERE tx_hash = $1 AND status IN ('tx_submitted', 'tx_pending', 'tx_confirmed')`, [txHash, finalized ? "tx_confirmed" : "tx_pending"]);

    if (!finalized) throw new Error("Waiting for more confirmations");

    await this.blockchainQueue.add("sync-transaction-events", { txHash, chainId, blockNumber: Number(receipt.blockNumber) }, { jobId: `sync-transaction-events-${chainId}-${txHash}` });
    return { status: "finalized", txHash, confirmations };
  }

  async syncTransactionEvents(job: Job<BlockchainJobData>) {
    const txHash = this.requireTxHash(job);
    const chainId = this.requireChainId(job);
    const blockNumber = job.data.blockNumber;
    if (blockNumber === undefined) throw new Error("blockNumber is required");
    return this.indexLogs({ chainId, fromBlock: BigInt(blockNumber), toBlock: BigInt(blockNumber), txHash });
  }

  async indexContractEvents(job: Job<BlockchainJobData>) {
    const chainId = job.data.chainId ?? afroTraceChains.testnet.chainId;
    const contractAddress = this.contractAddress(chainId);
    const client = this.publicClient(chainId);
    const cursor = await this.pool.query<{ last_processed_block: string }>(
      `SELECT last_processed_block FROM indexer_cursors WHERE chain_id = $1 AND contract_address = $2 AND event_group = 'artwork'`,
      [chainId, contractAddress],
    );
    const latestBlock = await client.getBlockNumber();
    const fromBlock = BigInt(job.data.fromBlock ?? Number(cursor.rows[0]?.last_processed_block ?? 0) + 1);
    const toBlock = BigInt(job.data.toBlock ?? Math.max(Number(fromBlock), Number(latestBlock) - 1));
    const result = await this.indexLogs({ chainId, fromBlock, toBlock });
    await this.pool.query(
      `
        INSERT INTO indexer_cursors (chain_id, contract_address, event_group, last_processed_block)
        VALUES ($1, $2, 'artwork', $3)
        ON CONFLICT (chain_id, contract_address, event_group)
        DO UPDATE SET last_processed_block = GREATEST(indexer_cursors.last_processed_block, EXCLUDED.last_processed_block), updated_at = now()
      `,
      [chainId, contractAddress, toBlock.toString()],
    );
    return result;
  }

  async reconcileMintIntent(job: Job<BlockchainJobData>) {
    const txHash = this.requireTxHash(job);
    const chainId = this.requireChainId(job);
    await this.blockchainQueue.add("track-transaction", { txHash, chainId, action: job.data.action ?? "mint_artwork" }, { jobId: `track-transaction-${chainId}-${txHash}` });
    return { queued: true, txHash };
  }

  private async indexLogs(input: { chainId: number; fromBlock: bigint; toBlock: bigint; txHash?: `0x${string}` }) {
    const client = this.publicClient(input.chainId);
    const logs = await client.getLogs({
      address: this.contractAddress(input.chainId) as `0x${string}`,
      fromBlock: input.fromBlock,
      toBlock: input.toBlock,
    });
    const filteredLogs = input.txHash ? logs.filter((log) => log.transactionHash?.toLowerCase() === input.txHash) : logs;

    for (const log of filteredLogs) {
      const decoded = this.tryDecodeLog(log);
      if (!decoded || !log.transactionHash || log.logIndex === null || log.blockNumber === null) continue;

      const db = await this.pool.connect();
      try {
        await db.query("BEGIN");
        const insertedEvent = await db.query<{ id: string }>(
          `
            INSERT INTO blockchain_events (chain_id, contract_address, event_name, tx_hash, block_number, log_index, payload, processed_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, now())
            ON CONFLICT (chain_id, tx_hash, log_index) DO NOTHING
            RETURNING id
          `,
          [input.chainId, this.contractAddress(input.chainId), decoded.eventName, log.transactionHash.toLowerCase(), log.blockNumber.toString(), log.logIndex, this.stringifyJson(decoded.args)],
        );
        if (insertedEvent.rows.length > 0) {
          if (decoded.eventName === "ArtworkMinted") await this.applyArtworkMintedProjection(db, input.chainId, log, decoded.args as Record<string, unknown>);
          if (decoded.eventName === "Transfer") await this.applyTransferProjection(db, input.chainId, log, decoded.args as Record<string, unknown>);
        }
        await db.query("COMMIT");
      } catch (error) {
        await db.query("ROLLBACK");
        throw error;
      } finally {
        db.release();
      }
    }

    return { indexed: filteredLogs.length, fromBlock: input.fromBlock.toString(), toBlock: input.toBlock.toString() };
  }

  private async applyArtworkMintedProjection(db: PoolClient, chainId: number, log: Log, args: Record<string, unknown>) {
    const txHash = log.transactionHash?.toLowerCase();
    if (!txHash) return;
    const mintIntentResult = await db.query<{ id: string; artwork_id: string }>(`SELECT id, artwork_id FROM mint_intents WHERE tx_hash = $1 FOR UPDATE`, [txHash]);
    const mintIntent = mintIntentResult.rows[0];
    if (!mintIntent) return;

    const tokenId = String(args.tokenId);
    const creator = normalizeAddress(String(args.creator));
    const owner = normalizeAddress(String(args.owner));
    const metadataURI = String(args.metadataURI);
    const metadataHash = String(args.metadataHash);
    const royaltyBps = Number(args.royaltyBps);

    await db.query(`UPDATE mint_intents SET status = 'completed', updated_at = now() WHERE id = $1`, [mintIntent.id]);
    await db.query(
      `
        INSERT INTO artwork_nfts (
          artwork_id, chain_id, contract_address, token_id, creator_wallet_address, current_owner_wallet_address,
          metadata_uri, metadata_hash, royalty_bps, mint_tx_hash, mint_status, minted_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'minted', now())
        ON CONFLICT (artwork_id, chain_id, contract_address)
        DO UPDATE SET token_id = EXCLUDED.token_id,
                      creator_wallet_address = EXCLUDED.creator_wallet_address,
                      current_owner_wallet_address = EXCLUDED.current_owner_wallet_address,
                      metadata_uri = EXCLUDED.metadata_uri,
                      metadata_hash = EXCLUDED.metadata_hash,
                      royalty_bps = EXCLUDED.royalty_bps,
                      mint_tx_hash = EXCLUDED.mint_tx_hash,
                      mint_status = 'minted',
                      minted_at = COALESCE(artwork_nfts.minted_at, now()),
                      updated_at = now()
      `,
      [mintIntent.artwork_id, chainId, this.contractAddress(chainId), tokenId, creator, owner, metadataURI, metadataHash, royaltyBps, txHash],
    );
    await db.query(`UPDATE artworks SET mint_status = 'minted', provenance_status = 'anchored', current_owner_wallet_address = $2, updated_at = now() WHERE id = $1`, [mintIntent.artwork_id, owner]);
    await this.createBlockchainProvenance(db, mintIntent.artwork_id, "on_chain_mint", {
      tokenId,
      creatorWalletAddress: creator,
      ownerWalletAddress: owner,
      metadataURI,
      metadataHash,
      royaltyBps,
      txHash,
      blockNumber: log.blockNumber?.toString(),
    });
  }

  private async applyTransferProjection(db: PoolClient, chainId: number, log: Log, args: Record<string, unknown>) {
    const tokenId = String(args.tokenId);
    const nft = await db.query<{ id: string; artwork_id: string }>(
      `SELECT id, artwork_id FROM artwork_nfts WHERE chain_id = $1 AND contract_address = $2 AND token_id = $3 FOR UPDATE`,
      [chainId, this.contractAddress(chainId), tokenId],
    );
    const row = nft.rows[0];
    if (!row) return;

    const from = normalizeAddress(String(args.from));
    const to = normalizeAddress(String(args.to));
    await db.query(`UPDATE artwork_nfts SET current_owner_wallet_address = $2, updated_at = now() WHERE id = $1`, [row.id, to]);
    await db.query(`UPDATE artworks SET current_owner_wallet_address = $2, updated_at = now() WHERE id = $1`, [row.artwork_id, to]);
    if (from !== "0x0000000000000000000000000000000000000000") {
      await this.createBlockchainProvenance(db, row.artwork_id, "on_chain_transfer", {
        tokenId,
        previousOwnerWalletAddress: from,
        newOwnerWalletAddress: to,
        txHash: log.transactionHash?.toLowerCase(),
        blockNumber: log.blockNumber?.toString(),
      });
    }
  }

  private async createBlockchainProvenance(db: PoolClient, artworkId: string, eventType: string, eventData: Record<string, unknown>) {
    const previous = await db.query<{ record_hash: string }>(`SELECT record_hash FROM provenance_records WHERE artwork_id = $1 ORDER BY created_at DESC LIMIT 1`, [artworkId]);
    const previousHash = previous.rows[0]?.record_hash ?? null;
    const createdAt = new Date();
    const recordHash = createHash("sha256").update(JSON.stringify({ artworkId, eventType, eventData, previousRecordHash: previousHash, createdAt: createdAt.toISOString() })).digest("hex");
    await db.query(
      `
        INSERT INTO provenance_records (artwork_id, event_type, event_data, previous_record_hash, record_hash, blockchain_tx_hash, anchored_at, created_at)
        VALUES ($1, $2, $3::jsonb, $4, $5, $6, now(), $7)
      `,
      [artworkId, eventType, this.stringifyJson(eventData), previousHash, recordHash, eventData.txHash ?? null, createdAt],
    );
  }

  private tryDecodeLog(log: Log) {
    for (const eventAbi of afroTraceArtworkEvents) {
      try {
        return decodeEventLog({ abi: [eventAbi], data: log.data, topics: log.topics });
      } catch {
        continue;
      }
    }
    return null;
  }

  private publicClient(chainId: number) {
    const rpcUrl = this.config.getOrThrow<string>("BLOCKCHAIN_RPC_URL");
    return createAfroTracePublicClient({ chainId, rpcUrl });
  }

  private contractAddress(chainId: number): string {
    const configuredAddress = this.config.get<string>("CONTRACT_ADDRESS");
    return normalizeAddress(configuredAddress || this.deploymentContractAddress(chainId));
  }

  private deploymentContractAddress(chainId: number): string {
    const chain = Object.values(afroTraceChains).find((candidate) => candidate.chainId === chainId);
    const deploymentPath = chain ? this.resolveDeploymentPath(chain.deploymentFile) : null;
    if (!deploymentPath) throw new Error("Artwork NFT contract address is not configured.");

    const deployment = JSON.parse(readFileSync(deploymentPath, "utf8")) as { address?: string };
    if (!deployment.address) throw new Error("Artwork NFT contract address is not configured.");
    return deployment.address;
  }

  private resolveDeploymentPath(deploymentFile: string): string | null {
    const candidates = [
      resolve(process.cwd(), deploymentFile),
      resolve(process.cwd(), "..", deploymentFile),
      resolve(process.cwd(), "..", "..", deploymentFile),
    ];
    return candidates.find((candidate) => existsSync(candidate)) ?? null;
  }

  private requireTxHash(job: Job<BlockchainJobData>): `0x${string}` {
    if (!job.data.txHash) throw new Error("txHash is required");
    return job.data.txHash.toLowerCase() as `0x${string}`;
  }

  private requireChainId(job: Job<BlockchainJobData>): number {
    if (!job.data.chainId) throw new Error("chainId is required");
    return job.data.chainId;
  }

  private stringifyJson(value: unknown): string {
    return JSON.stringify(value, (_, nestedValue) => (typeof nestedValue === "bigint" ? nestedValue.toString() : nestedValue));
  }

  private async failMintIntent(txHash: string, status: string) {
    await this.pool.query(`UPDATE mint_intents SET status = $2, updated_at = now() WHERE tx_hash = $1`, [txHash, status]);
  }
}
