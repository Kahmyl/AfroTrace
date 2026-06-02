import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import type { Server } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { ArgumentsHost, Catch, HttpException, INestApplication, INestApplicationContext, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DataSource, Repository } from "typeorm";
import { createPublicClient, createWalletClient, http, type Address } from "viem";
import { hardhat } from "viem/chains";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { API_GLOBAL_PREFIX } from "@afrotrace/shared-utils";
import { afroTraceArtworkAbi, afroTraceChains } from "@afrotrace/blockchain-sdk";
import { ApiResponseInterceptor } from "../src/common/interceptors/api-response.interceptor";
import { RequestContextInterceptor } from "../src/common/interceptors/request-context.interceptor";
import { RequestIdInterceptor } from "../src/common/interceptors/request-id.interceptor";
import { HttpExceptionFilter } from "../src/common/filters/http-exception.filter";
import { requestContextMiddleware } from "../src/common/middleware/request-context.middleware";
import { seedArtworkCategories } from "../src/database/seeds/system/categories.seed";
import { PasswordHasherService } from "../src/common/utils/password-hasher.service";
import { User } from "../src/modules/users/entities/user.entity";
import { UserRole } from "../src/modules/users/enums/user-role.enum";
import { UserStatus } from "../src/modules/users/enums/user-status.enum";
import { BlockchainWorkerService } from "../../worker/src/services/blockchain.service";
import { PaymentProcessor } from "../../worker/src/processors/payment.processor";
import { cleanupLiveE2eData } from "./live-e2e-cleanup";

const describeLive = process.env.RUN_LIVE_E2E === "1" ? describe : describe.skip;
const api = `/${API_GLOBAL_PREFIX}`;
const rpcUrl = "http://127.0.0.1:8545";
const deployer = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
let artistWallet: PrivateKeyAccount;
let buyerWallet: PrivateKeyAccount;
let secondBuyerWallet: PrivateKeyAccount;

type ApiBody<T> = {
  success: boolean;
  data: T;
  requestId: string;
};

type LoginResponse = {
  accessToken: string;
  user: { id: string; role: string };
};

type EntityResponse = {
  id: string;
  status?: string;
  verificationStatus?: string;
  mintStatus?: string;
};

type MintIntentResponse = {
  mintIntentId: string;
  chainId: number;
  contractAddress: Address;
  functionName: "mintArtwork";
  args: [Address, Address, string, `0x${string}`, number];
  metadataHash: `0x${string}`;
  metadataUri: string;
};

@Catch()
class DebugHttpExceptionFilter extends HttpExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    if (process.env.RUN_LIVE_E2E === "1" && !(exception instanceof HttpException)) {
      console.error("Live blockchain E2E uncaught exception", exception);
    }
    super.catch(exception, host);
  }
}

function expectApiSuccess<T>(body: ApiBody<T>): T {
  expect(body.success).toBe(true);
  expect(body.requestId).toEqual(expect.any(String));
  return body.data;
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function waitFor<T>(fn: () => Promise<T | null | undefined>, label: string, timeoutMs = 30_000): Promise<T> {
  const start = Date.now();
  let lastValue: T | null | undefined;
  while (Date.now() - start < timeoutMs) {
    lastValue = await fn();
    if (lastValue) return lastValue;
    await delay(500);
  }
  throw new Error(`Timed out waiting for ${label}. Last value: ${JSON.stringify(lastValue)}`);
}

async function ensureHardhatNode(): Promise<ChildProcessWithoutNullStreams | null> {
  if (await isRpcReady()) return null;

  const child = spawn("node_modules/.bin/hardhat", ["node"], {
    cwd: "/Users/habibkamil/Documents/monorepo/AfroTrace/blockchain",
    env: process.env,
  });

  child.stdout.on("data", () => undefined);
  child.stderr.on("data", (chunk) => {
    if (process.env.DEBUG_LIVE_E2E === "1") process.stderr.write(chunk);
  });

  await waitFor(() => isRpcReady().then((ready) => (ready ? true : null)), "Hardhat RPC", 30_000);
  return child;
}

async function isRpcReady() {
  try {
    const response = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function mineBlock() {
  await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "evm_mine", params: [] }),
  });
}

async function deployArtworkContract(): Promise<Address> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const artifact = require("../../../blockchain/artifacts/contracts/AfroTraceArtwork.sol/AfroTraceArtwork.json") as { bytecode: `0x${string}` };
  const publicClient = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
  const walletClient = createWalletClient({ account: deployer, chain: hardhat, transport: http(rpcUrl) });
  const hash = await walletClient.deployContract({
    abi: afroTraceArtworkAbi,
    bytecode: artifact.bytecode,
    args: [deployer.address],
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (!receipt.contractAddress) throw new Error("Contract deployment did not produce an address.");
  return receipt.contractAddress;
}

async function fundWallet(address: Address) {
  const publicClient = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
  const walletClient = createWalletClient({ account: deployer, chain: hardhat, transport: http(rpcUrl) });
  const hash = await walletClient.sendTransaction({ to: address, value: 10_000_000_000_000_000_000n });
  await publicClient.waitForTransactionReceipt({ hash });
}

async function register(httpServer: Server, input: { firstName: string; lastName: string; email: string; password: string; role: UserRole }) {
  const response = await request(httpServer).post(`${api}/auth/register`).send(input).expect(201);
  return expectApiSuccess<EntityResponse>(response.body);
}

async function login(httpServer: Server, email: string, password: string) {
  const response = await request(httpServer).post(`${api}/auth/login`).send({ email, password }).expect(200);
  return expectApiSuccess<LoginResponse>(response.body);
}

describeLive("live blockchain E2E", () => {
  let app: INestApplication;
  let workerApp: INestApplicationContext;
  let dataSource: DataSource;
  let userRepository: Repository<User>;
  let blockchainWorker: BlockchainWorkerService;
  let paymentProcessor: PaymentProcessor;
  let httpServer: Server;
  let hardhatProcess: ChildProcessWithoutNullStreams | null = null;
  let runId: string;

  beforeAll(async () => {
    try {
      process.env.DATABASE_URL ??= "postgresql://afrotrace:afrotrace@127.0.0.1:55432/afrotrace";
      process.env.REDIS_URL ??= "redis://127.0.0.1:56379";
      process.env.JWT_SECRET ??= "live-e2e-test-secret";
      process.env.JWT_ACCESS_TOKEN_TTL ??= "15m";
      process.env.JWT_REFRESH_TOKEN_TTL ??= "30d";
      process.env.BLOCKCHAIN_RPC_URL = rpcUrl;
      process.env.AI_SERVICE_URL ??= "http://localhost:8000";
      process.env.OUTBOX_CONSUMER_AUTOSTART = "false";

      hardhatProcess = await ensureHardhatNode();
      process.env.CONTRACT_ADDRESS = await deployArtworkContract();
      artistWallet = privateKeyToAccount(generatePrivateKey());
      buyerWallet = privateKeyToAccount(generatePrivateKey());
      secondBuyerWallet = privateKeyToAccount(generatePrivateKey());
      await fundWallet(artistWallet.address);
      await fundWallet(buyerWallet.address);
      await fundWallet(secondBuyerWallet.address);

      const { createMigrationDataSource } = await import("../src/database/migration-data-source");
      const migrationDataSource = createMigrationDataSource();
      await migrationDataSource.initialize();
      await migrationDataSource.runMigrations();
      await seedArtworkCategories(migrationDataSource);
      await migrationDataSource.destroy();

      const { AppModule } = await import("../src/app.module");
      const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
      app = moduleRef.createNestApplication();
      app.setGlobalPrefix(API_GLOBAL_PREFIX);
      app.use(requestContextMiddleware);
      app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
      app.useGlobalInterceptors(new RequestContextInterceptor(), new RequestIdInterceptor(), new ApiResponseInterceptor());
      app.useGlobalFilters(new DebugHttpExceptionFilter());
      await app.init();

      const { WorkerModule } = await import("../../worker/src/worker.module");
      workerApp = await Test.createTestingModule({ imports: [WorkerModule] }).compile();
      await workerApp.init();
      blockchainWorker = workerApp.get(BlockchainWorkerService);
      paymentProcessor = workerApp.get(PaymentProcessor);

      dataSource = app.get(DataSource);
      userRepository = dataSource.getRepository(User);
      httpServer = app.getHttpServer() as Server;
      runId = `${Date.now()}-${randomUUID().slice(0, 8)}`;

      const passwordHasher = app.get(PasswordHasherService);
      await userRepository.save(
        userRepository.create({
          firstName: "Chain",
          lastName: "Admin",
          email: `chain-admin-${runId}@afrotrace.test`,
          passwordHash: await passwordHasher.hash("AdminPass123!"),
          role: UserRole.Admin,
          status: UserStatus.Active,
          walletAddress: null,
        }),
      );
    } catch (error) {
      console.error("Live blockchain E2E beforeAll failed", error);
      throw error;
    }
  }, 120_000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await cleanupLiveE2eData(dataSource);
    }
    await workerApp?.close();
    await app?.close();
    if (hardhatProcess) {
      hardhatProcess.kill("SIGTERM");
    }
  });

  it("mints, indexes provenance, verifies ownership, transfers ownership, and exposes royalties", async () => {
    const artistEmail = `chain-artist-${runId}@afrotrace.test`;
    const buyerEmail = `chain-buyer-${runId}@afrotrace.test`;
    const secondBuyerEmail = `chain-buyer-2-${runId}@afrotrace.test`;
    const adminEmail = `chain-admin-${runId}@afrotrace.test`;
    const artistPassword = "ArtistPass123!";
    const buyerPassword = "BuyerPass123!";
    const adminPassword = "AdminPass123!";
    const artworkTitle = `Chain E2E Textile ${runId}`;

    await register(httpServer, {
      firstName: "Chain",
      lastName: "Artist",
      email: artistEmail,
      password: artistPassword,
      role: UserRole.Artist,
    });
    await register(httpServer, {
      firstName: "Chain",
      lastName: "Buyer",
      email: buyerEmail,
      password: buyerPassword,
      role: UserRole.Buyer,
    });
    await register(httpServer, {
      firstName: "Chain",
      lastName: "Buyer Two",
      email: secondBuyerEmail,
      password: buyerPassword,
      role: UserRole.Buyer,
    });

    const artistLogin = await login(httpServer, artistEmail, artistPassword);
    const buyerLogin = await login(httpServer, buyerEmail, buyerPassword);
    const secondBuyerLogin = await login(httpServer, secondBuyerEmail, buyerPassword);
    const adminLogin = await login(httpServer, adminEmail, adminPassword);
    const artistToken = artistLogin.accessToken;
    const buyerToken = buyerLogin.accessToken;
    const secondBuyerToken = secondBuyerLogin.accessToken;
    const adminToken = adminLogin.accessToken;

    const nonceResponse = await request(httpServer).post(`${api}/wallets/nonce`).set(auth(artistToken)).send({ walletAddress: artistWallet.address }).expect(201);
    const nonce = expectApiSuccess<{ walletAddress: string; nonce: string; message: string }>(nonceResponse.body);
    const signature = await artistWallet.signMessage({ message: nonce.message });
    await request(httpServer)
      .post(`${api}/wallets/verify`)
      .set(auth(artistToken))
      .send({ walletAddress: artistWallet.address, nonce: nonce.nonce, message: nonce.message, signature })
      .expect(201);

    const buyerNonceResponse = await request(httpServer).post(`${api}/wallets/nonce`).set(auth(buyerToken)).send({ walletAddress: buyerWallet.address }).expect(201);
    const buyerNonce = expectApiSuccess<{ walletAddress: string; nonce: string; message: string }>(buyerNonceResponse.body);
    const buyerSignature = await buyerWallet.signMessage({ message: buyerNonce.message });
    await request(httpServer)
      .post(`${api}/wallets/verify`)
      .set(auth(buyerToken))
      .send({ walletAddress: buyerWallet.address, nonce: buyerNonce.nonce, message: buyerNonce.message, signature: buyerSignature })
      .expect(201);

    const secondBuyerNonceResponse = await request(httpServer).post(`${api}/wallets/nonce`).set(auth(secondBuyerToken)).send({ walletAddress: secondBuyerWallet.address }).expect(201);
    const secondBuyerNonce = expectApiSuccess<{ walletAddress: string; nonce: string; message: string }>(secondBuyerNonceResponse.body);
    const secondBuyerSignature = await secondBuyerWallet.signMessage({ message: secondBuyerNonce.message });
    await request(httpServer)
      .post(`${api}/wallets/verify`)
      .set(auth(secondBuyerToken))
      .send({ walletAddress: secondBuyerWallet.address, nonce: secondBuyerNonce.nonce, message: secondBuyerNonce.message, signature: secondBuyerSignature })
      .expect(201);

    const artistProfileResponse = await request(httpServer)
      .post(`${api}/artists/profile`)
      .set(auth(artistToken))
      .send({ displayName: `Chain Studio ${runId}`, bio: "Blockchain E2E artist.", country: "NG", region: "Lagos", specialty: "Textile" })
      .expect(201);
    const artistProfile = expectApiSuccess<EntityResponse>(artistProfileResponse.body);
    await request(httpServer).post(`${api}/artists/profiles/${artistProfile.id}/verify`).set(auth(adminToken)).expect(201);

    const artworkResponse = await request(httpServer)
      .post(`${api}/artworks`)
      .set(auth(artistToken))
      .send({
        title: artworkTitle,
        description: "Blockchain provenance E2E artwork.",
        story: "Minting, indexing, transfer, and royalty test.",
        priceAmount: 250000,
        priceCurrency: "USD",
        originCountry: "NG",
        originRegion: "Lagos",
        culture: "Yoruba",
        materials: "Cotton, natural dye",
        yearCreated: 2026,
        media: [
          {
            cloudinaryPublicId: `afrotrace/chain-e2e/${runId}`,
            secureUrl: "https://res.cloudinary.com/afrotrace-demo/image/upload/v1/chain-e2e.jpg",
            thumbnailUrl: "https://res.cloudinary.com/afrotrace-demo/image/upload/c_fill,w_400,h_400/v1/chain-e2e.jpg",
            format: "jpg",
            width: 1600,
            height: 1200,
            resourceType: "image",
            position: 0,
            isPrimary: true,
          },
        ],
      })
      .expect(201);
    const artwork = expectApiSuccess<EntityResponse>(artworkResponse.body);
    await request(httpServer).post(`${api}/artworks/${artwork.id}/submit-review`).set(auth(artistToken)).expect(201);
    await request(httpServer).post(`${api}/artworks/${artwork.id}/approve`).set(auth(adminToken)).send({ status: "approved", reason: "Blockchain E2E approved." }).expect(201);

    const mintIntentResponse = await request(httpServer)
      .post(`${api}/blockchain/artworks/${artwork.id}/mint-intents`)
      .set(auth(artistToken))
      .send({ chainId: afroTraceChains.localhost.chainId, royaltyBps: 500 })
      .expect(201);
    const mintIntent = expectApiSuccess<MintIntentResponse>(mintIntentResponse.body);

    const publicClient = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
    const deployerClient = createWalletClient({ account: deployer, chain: hardhat, transport: http(rpcUrl) });
    const mintTxHash = await deployerClient.writeContract({
      address: mintIntent.contractAddress,
      abi: afroTraceArtworkAbi,
      functionName: "mintArtwork",
      args: [mintIntent.args[0], mintIntent.args[1], mintIntent.args[2], mintIntent.args[3], BigInt(mintIntent.args[4])],
    });
    await publicClient.waitForTransactionReceipt({ hash: mintTxHash });
    await mineBlock();

    await request(httpServer).post(`${api}/blockchain/mint-intents/${mintIntent.mintIntentId}/submit-transaction`).set(auth(artistToken)).send({ txHash: mintTxHash }).expect(201);
    const mintReceipt = await publicClient.getTransactionReceipt({ hash: mintTxHash });
    await blockchainWorker.process({ name: "track-transaction", data: { txHash: mintTxHash, chainId: afroTraceChains.localhost.chainId, action: "mint_artwork" } } as never);
    await blockchainWorker.process({ name: "sync-transaction-events", data: { txHash: mintTxHash, chainId: afroTraceChains.localhost.chainId, blockNumber: Number(mintReceipt.blockNumber) } } as never);

    const mintedNft = await waitFor(async () => {
      const rows = await dataSource.query(
        `SELECT * FROM artwork_nfts WHERE artwork_id = $1 AND mint_status = 'minted' LIMIT 1`,
        [artwork.id],
      );
      return (rows as Array<{ token_id: string; current_owner_wallet_address: string; metadata_hash: string; royalty_bps: number }>)[0];
    }, "minted NFT projection");

    expect(mintedNft.token_id).toBe("0");
    expect(mintedNft.current_owner_wallet_address).toBe(artistWallet.address.toLowerCase());
    expect(mintedNft.metadata_hash).toBe(mintIntent.metadataHash);
    expect(Number(mintedNft.royalty_bps)).toBe(500);

    const artworkProjection = await dataSource.query(`SELECT mint_status, provenance_status, current_owner_wallet_address FROM artworks WHERE id = $1`, [artwork.id]);
    expect(artworkProjection[0]).toMatchObject({
      mint_status: "minted",
      provenance_status: "anchored",
      current_owner_wallet_address: artistWallet.address.toLowerCase(),
    });

    const mintProvenance = await dataSource.query(`SELECT * FROM provenance_records WHERE artwork_id = $1 AND event_type = 'on_chain_mint'`, [artwork.id]);
    expect(mintProvenance.length).toBeGreaterThan(0);

    const proofResponse = await request(httpServer).get(`${api}/blockchain/artworks/${artwork.id}/on-chain-proof`).expect(200);
    expect(expectApiSuccess<{ minted: boolean; nft: unknown }>(proofResponse.body).minted).toBe(true);

    const ownershipResponse = await request(httpServer).get(`${api}/blockchain/artworks/${artwork.id}/ownership`).expect(200);
    expect(expectApiSuccess<{ owner: string; chainOwner: string }>(ownershipResponse.body).chainOwner).toBe(artistWallet.address.toLowerCase());

    const royalty = await publicClient.readContract({
      address: mintIntent.contractAddress,
      abi: afroTraceArtworkAbi,
      functionName: "royaltyInfo",
      args: [0n, 10_000n],
    });
    expect(royalty[0].toLowerCase()).toBe(artistWallet.address.toLowerCase());
    expect(royalty[1]).toBe(500n);

    const artistClient = createWalletClient({ account: artistWallet, chain: hardhat, transport: http(rpcUrl) });
    const transferTxHash = await artistClient.writeContract({
      address: mintIntent.contractAddress,
      abi: afroTraceArtworkAbi,
      functionName: "transferFrom",
      args: [artistWallet.address, buyerWallet.address, 0n],
    });
    const transferReceipt = await publicClient.waitForTransactionReceipt({ hash: transferTxHash });
    await mineBlock();

    await blockchainWorker.process({ name: "sync-transaction-events", data: { txHash: transferTxHash, chainId: afroTraceChains.localhost.chainId, blockNumber: Number(transferReceipt.blockNumber) } } as never);

    await waitFor(async () => {
      const rows = await dataSource.query(
        `SELECT current_owner_wallet_address FROM artwork_nfts WHERE artwork_id = $1 AND current_owner_wallet_address = $2 LIMIT 1`,
        [artwork.id, buyerWallet.address.toLowerCase()],
      );
      return rows[0];
    }, "transfer owner projection");

    const transferProvenance = await dataSource.query(`SELECT * FROM provenance_records WHERE artwork_id = $1 AND event_type = 'on_chain_transfer'`, [artwork.id]);
    expect(transferProvenance.length).toBeGreaterThan(0);

    const transferredOwnershipResponse = await request(httpServer).get(`${api}/blockchain/artworks/${artwork.id}/ownership`).expect(200);
    expect(expectApiSuccess<{ owner: string; chainOwner: string }>(transferredOwnershipResponse.body).chainOwner).toBe(buyerWallet.address.toLowerCase());

    await request(httpServer).post(`${api}/artworks/${artwork.id}/list`).set(auth(artistToken)).expect(201);
    const primaryOrderResponse = await request(httpServer)
      .post(`${api}/orders`)
      .set({ ...auth(buyerToken), "idempotency-key": `primary-order-${runId}` })
      .send({ artworkIds: [artwork.id], currency: "USD" })
      .expect(201);
    const primaryOrder = expectApiSuccess<{ id: string; status: string; paymentStatus: string }>(primaryOrderResponse.body);
    const primaryPaymentResponse = await request(httpServer)
      .post(`${api}/payments/orders/${primaryOrder.id}/pay`)
      .set({ ...auth(buyerToken), "idempotency-key": `primary-pay-${runId}` })
      .expect(201);
    const primaryPayment = expectApiSuccess<{ id: string; status: string }>(primaryPaymentResponse.body);
    expect(primaryPayment.status).toBe("succeeded");
    await paymentProcessor.process({ name: "settle-payouts", data: { paymentId: primaryPayment.id, orderId: primaryOrder.id } } as never);
    await request(httpServer).post(`${api}/orders/${primaryOrder.id}/complete`).set({ ...auth(adminToken), "idempotency-key": `primary-complete-${runId}` }).expect(201);

    const resaleListingResponse = await request(httpServer)
      .post(`${api}/resales`)
      .set(auth(buyerToken))
      .send({ artworkId: artwork.id, priceAmount: 400000, priceCurrency: "USD" })
      .expect(201);
    const resaleListing = expectApiSuccess<{ id: string; type: string; royaltyBps: number }>(resaleListingResponse.body);
    expect(resaleListing).toMatchObject({ type: "resale", royaltyBps: 500 });

    const resaleOrderResponse = await request(httpServer)
      .post(`${api}/orders`)
      .set({ ...auth(secondBuyerToken), "idempotency-key": `resale-order-${runId}` })
      .send({ listingIds: [resaleListing.id], currency: "USD" })
      .expect(201);
    const resaleOrder = expectApiSuccess<{ id: string; totalAmount: number; paymentStatus: string }>(resaleOrderResponse.body);
    expect(resaleOrder.totalAmount).toBe(440000);

    const resalePaymentResponse = await request(httpServer)
      .post(`${api}/payments/orders/${resaleOrder.id}/pay`)
      .set({ ...auth(secondBuyerToken), "idempotency-key": `resale-pay-${runId}` })
      .expect(201);
    const resalePayment = expectApiSuccess<{ id: string; status: string }>(resalePaymentResponse.body);
    expect(resalePayment.status).toBe("succeeded");
    await paymentProcessor.process({ name: "settle-payouts", data: { paymentId: resalePayment.id, orderId: resaleOrder.id } } as never);

    const resaleLedgerRows = await dataSource.query(`SELECT COALESCE(SUM(amount), 0)::int AS total FROM ledger_entries WHERE order_id = $1`, [resaleOrder.id]);
    expect(Number(resaleLedgerRows[0].total)).toBe(0);
    const royaltyRows = await dataSource.query(`SELECT royalty_bps, royalty_amount, status FROM royalty_events WHERE order_id = $1`, [resaleOrder.id]);
    expect(royaltyRows[0]).toMatchObject({ royalty_bps: 500, royalty_amount: 20000, status: "paid" });
    const payoutRows = await dataSource.query(`SELECT type, amount, status FROM payouts WHERE order_id = $1 ORDER BY type`, [resaleOrder.id]);
    expect(payoutRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "artist_royalty", amount: 20000, status: "paid" }),
        expect.objectContaining({ type: "seller", amount: 380000, status: "paid" }),
      ]),
    );

    const buyerClient = createWalletClient({ account: buyerWallet, chain: hardhat, transport: http(rpcUrl) });
    const resaleTransferTxHash = await buyerClient.writeContract({
      address: mintIntent.contractAddress,
      abi: afroTraceArtworkAbi,
      functionName: "transferFrom",
      args: [buyerWallet.address, secondBuyerWallet.address, 0n],
    });
    const resaleTransferReceipt = await publicClient.waitForTransactionReceipt({ hash: resaleTransferTxHash });
    await mineBlock();
    await blockchainWorker.process({ name: "sync-transaction-events", data: { txHash: resaleTransferTxHash, chainId: afroTraceChains.localhost.chainId, blockNumber: Number(resaleTransferReceipt.blockNumber) } } as never);
    await request(httpServer).post(`${api}/orders/${resaleOrder.id}/complete`).set({ ...auth(adminToken), "idempotency-key": `resale-complete-${runId}` }).expect(201);

    const finalOwnershipResponse = await request(httpServer).get(`${api}/blockchain/artworks/${artwork.id}/ownership`).expect(200);
    expect(expectApiSuccess<{ owner: string; chainOwner: string }>(finalOwnershipResponse.body).chainOwner).toBe(secondBuyerWallet.address.toLowerCase());
  }, 120_000);
});
