import "reflect-metadata";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { ArgumentsHost, Catch, HttpException, INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DataSource, Repository } from "typeorm";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { API_GLOBAL_PREFIX } from "@afrotrace/shared-utils";
import { ApiResponseInterceptor } from "../src/common/interceptors/api-response.interceptor";
import { RequestContextInterceptor } from "../src/common/interceptors/request-context.interceptor";
import { RequestIdInterceptor } from "../src/common/interceptors/request-id.interceptor";
import { HttpExceptionFilter } from "../src/common/filters/http-exception.filter";
import { requestContextMiddleware } from "../src/common/middleware/request-context.middleware";
import { seedArtworkCategories } from "../src/database/seeds/system/categories.seed";
import { AuditAction } from "../src/modules/audit/enums/audit-action.enum";
import { User } from "../src/modules/users/entities/user.entity";
import { UserRole } from "../src/modules/users/enums/user-role.enum";
import { UserStatus } from "../src/modules/users/enums/user-status.enum";
import { PasswordHasherService } from "../src/common/utils/password-hasher.service";
import { cleanupLiveE2eData } from "./live-e2e-cleanup";

const describeLive = process.env.RUN_LIVE_E2E === "1" ? describe : describe.skip;
const api = `/${API_GLOBAL_PREFIX}`;

type ApiBody<T> = {
  success: boolean;
  data: T;
  requestId: string;
};

type ApiErrorBody = {
  success: false;
  error: {
    code: string;
    message: string;
  };
  requestId: string;
};

type LoginResponse = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    role: string;
    status: string;
  };
};

type EntityResponse = {
  id: string;
  status?: string;
  verificationStatus?: string;
  walletAddress?: string | null;
  paymentStatus?: string;
};

type PaginatedResponse<T> = {
  items: T[];
  meta: {
    totalItems: number;
  };
};

type IntelligenceRunResponse = {
  id: string;
  status: string;
  metadata: Record<string, unknown>;
};

type PricingSuggestionResponse = {
  artworkId: string;
  suggestedMinAmount: number;
  suggestedMaxAmount: number;
  confidence: string;
  reasonCodes: string[];
};

type ArtistIntelligenceResponse = {
  performance: { artistId: string; listedCount: number; soldCount: number; demandLevel: string } | null;
  pricingSuggestions: PricingSuggestionResponse[];
};

type IntelligenceHealthResponse = {
  latestRun: IntelligenceRunResponse | null;
  demandSignals: number;
  pricingSuggestions: number;
};

@Catch()
class DebugHttpExceptionFilter extends HttpExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    if (process.env.RUN_LIVE_E2E === "1" && !(exception instanceof HttpException)) {
      console.error("Live E2E uncaught exception", exception);
    }
    super.catch(exception, host);
  }
}

function configureLiveEnvironment() {
  process.env.DATABASE_URL ??= "postgresql://afrotrace:afrotrace@127.0.0.1:55432/afrotrace";
  process.env.REDIS_URL ??= "redis://127.0.0.1:56379";
  process.env.JWT_SECRET ??= "live-e2e-test-secret";
  process.env.JWT_ACCESS_TOKEN_TTL ??= "15m";
  process.env.JWT_REFRESH_TOKEN_TTL ??= "30d";
  process.env.BLOCKCHAIN_RPC_URL ??= "http://127.0.0.1:8545";
  process.env.AI_SERVICE_URL ??= "http://localhost:8000";
  process.env.CORS_ORIGINS ??= "http://localhost:5175,http://localhost:5174,http://localhost:5173";
  process.env.PORT ??= "3000";
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function expectApiSuccess<T>(body: ApiBody<T>) {
  expect(body.success).toBe(true);
  expect(body.requestId).toEqual(expect.any(String));
  return body.data;
}

function expectApiError(body: ApiErrorBody, code: string) {
  expect(body.success).toBe(false);
  expect(body.requestId).toEqual(expect.any(String));
  expect(body.error.code).toBe(code);
}

async function register(httpServer: Server, input: { firstName: string; lastName: string; email: string; password: string; role: UserRole }) {
  const response = await request(httpServer).post(`${api}/auth/register`).send(input).expect(201);
  return expectApiSuccess<EntityResponse>(response.body);
}

async function login(httpServer: Server, email: string, password: string) {
  const response = await request(httpServer).post(`${api}/auth/login`).send({ email, password }).expect(200);
  return expectApiSuccess<LoginResponse>(response.body);
}

describeLive("live marketplace E2E", () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let userRepository: Repository<User>;
  let httpServer: Server;
  let runId: string;

  beforeAll(async () => {
    configureLiveEnvironment();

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

    dataSource = app.get(DataSource);
    userRepository = dataSource.getRepository(User);
    httpServer = app.getHttpServer() as Server;
    runId = `${Date.now()}-${randomUUID().slice(0, 8)}`;

    const passwordHasher = app.get(PasswordHasherService);
    await userRepository.save(
      userRepository.create({
        firstName: "Live",
        lastName: "Admin",
        email: `live-admin-${runId}@afrotrace.test`,
        passwordHash: await passwordHasher.hash("AdminPass123!"),
        role: UserRole.Admin,
        status: UserStatus.Active,
        walletAddress: null,
      }),
    );
  }, 120000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await cleanupLiveE2eData(dataSource);
    }
    await app?.close();
  });

  it("exercises public discovery, auth, wallet linking, artist review, artwork review, purchase, manual payment, completion, and audit trails", async () => {
    const buyerEmail = `live-buyer-${runId}@afrotrace.test`;
    const artistEmail = `live-artist-${runId}@afrotrace.test`;
    const adminEmail = `live-admin-${runId}@afrotrace.test`;
    const buyerPassword = "BuyerPass123!";
    const artistPassword = "ArtistPass123!";
    const adminPassword = "AdminPass123!";
    const artworkTitle = `Live E2E Textile ${runId}`;

    const health = await request(httpServer).get(`${api}/health`).expect(200);
    expectApiSuccess<{ status: string; service: string }>(health.body);

    const adminRegister = await request(httpServer)
      .post(`${api}/auth/register`)
      .send({ firstName: "Bad", lastName: "Admin", email: `blocked-admin-${runId}@afrotrace.test`, password: "AdminPass123!", role: UserRole.Admin })
      .expect(403);
    expectApiError(adminRegister.body, "ADMIN_REGISTRATION_DISABLED");

    const buyer = await register(httpServer, {
      firstName: "Live",
      lastName: "Buyer",
      email: buyerEmail,
      password: buyerPassword,
      role: UserRole.Buyer,
    });
    await register(httpServer, {
      firstName: "Live",
      lastName: "Artist",
      email: artistEmail,
      password: artistPassword,
      role: UserRole.Artist,
    });

    const buyerLogin = await login(httpServer, buyerEmail, buyerPassword);
    const artistLogin = await login(httpServer, artistEmail, artistPassword);
    const adminLogin = await login(httpServer, adminEmail, adminPassword);
    expect(buyerLogin.user.role).toBe(UserRole.Buyer);
    expect(artistLogin.user.role).toBe(UserRole.Artist);
    expect(adminLogin.user.role).toBe(UserRole.Admin);

    const buyerToken = buyerLogin.accessToken;
    const artistToken = artistLogin.accessToken;
    const adminToken = adminLogin.accessToken;

    const buyerCannotListOwnedArt = await request(httpServer).get(`${api}/artworks/me/list`).set(auth(buyerToken)).expect(403);
    expectApiError(buyerCannotListOwnedArt.body, "ARTWORK_LIST_FORBIDDEN");

    const walletAccount = privateKeyToAccount(generatePrivateKey());
    const nonceResponse = await request(httpServer).post(`${api}/wallets/nonce`).set(auth(buyerToken)).send({ walletAddress: walletAccount.address }).expect(201);
    const nonce = expectApiSuccess<{ walletAddress: string; nonce: string; message: string }>(nonceResponse.body);
    const signature = await walletAccount.signMessage({ message: nonce.message });
    const verifyWalletResponse = await request(httpServer)
      .post(`${api}/wallets/verify`)
      .set(auth(buyerToken))
      .send({ walletAddress: walletAccount.address, nonce: nonce.nonce, message: nonce.message, signature })
      .expect(201);
    expect(expectApiSuccess<{ linked: boolean; walletAddress: string }>(verifyWalletResponse.body)).toMatchObject({ linked: true, walletAddress: walletAccount.address.toLowerCase() });

    const unlinkWalletResponse = await request(httpServer).delete(`${api}/wallets/unlink`).set(auth(buyerToken)).expect(200);
    expect(expectApiSuccess<{ unlinked: boolean }>(unlinkWalletResponse.body).unlinked).toBe(true);

    const artistProfileResponse = await request(httpServer)
      .post(`${api}/artists/profile`)
      .set(auth(artistToken))
      .send({ displayName: `Live Studio ${runId}`, bio: "Live E2E artist profile.", country: "NG", region: "Lagos", specialty: "Textile" })
      .expect(201);
    const artistProfile = expectApiSuccess<EntityResponse>(artistProfileResponse.body);
    expect(artistProfile.verificationStatus).toBe("pending");

    const preVerificationArtwork = await request(httpServer)
      .post(`${api}/artworks`)
      .set(auth(artistToken))
      .send({ title: `Blocked ${artworkTitle}`, priceAmount: 100000, priceCurrency: "USD" })
      .expect(403);
    expectApiError(preVerificationArtwork.body, "ARTIST_NOT_VERIFIED");

    const pendingArtists = await request(httpServer).get(`${api}/artists/pending`).set(auth(adminToken)).expect(200);
    expect(expectApiSuccess<EntityResponse[]>(pendingArtists.body).some((profile) => profile.id === artistProfile.id)).toBe(true);

    const verifyArtistResponse = await request(httpServer).post(`${api}/artists/profiles/${artistProfile.id}/verify`).set(auth(adminToken)).expect(201);
    expect(expectApiSuccess<EntityResponse>(verifyArtistResponse.body).verificationStatus).toBe("verified");

    const myProfileResponse = await request(httpServer).get(`${api}/artists/profile/me`).set(auth(artistToken)).expect(200);
    expect(expectApiSuccess<EntityResponse>(myProfileResponse.body).id).toBe(artistProfile.id);

    const artworkResponse = await request(httpServer)
      .post(`${api}/artworks`)
      .set(auth(artistToken))
      .send({
        title: artworkTitle,
        description: "Keyword searchable artwork created by the live E2E suite.",
        story: "A full-stack test artwork exercising review, listing, and manual purchase flows.",
        priceAmount: 250000,
        priceCurrency: "USD",
        originCountry: "NG",
        originRegion: "Lagos",
        culture: "Yoruba",
        materials: "Cotton, natural dye",
        yearCreated: 2026,
        media: [
          {
            cloudinaryPublicId: `afrotrace/live-e2e/${runId}`,
            secureUrl: "https://res.cloudinary.com/afrotrace-demo/image/upload/v1/live-e2e.jpg",
            thumbnailUrl: "https://res.cloudinary.com/afrotrace-demo/image/upload/c_fill,w_400,h_400/v1/live-e2e.jpg",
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
    expect(artwork.status).toBe("draft");

    const submitResponse = await request(httpServer).post(`${api}/artworks/${artwork.id}/submit-review`).set(auth(artistToken)).expect(201);
    expect(expectApiSuccess<EntityResponse>(submitResponse.body).status).toBe("pending_review");

    const pendingArtworks = await request(httpServer).get(`${api}/artworks/pending/review`).set(auth(adminToken)).expect(200);
    expect(expectApiSuccess<EntityResponse[]>(pendingArtworks.body).some((item) => item.id === artwork.id)).toBe(true);

    const approveArtworkResponse = await request(httpServer).post(`${api}/artworks/${artwork.id}/approve`).set(auth(adminToken)).send({ status: "approved", reason: "E2E approved." }).expect(201);
    expect(expectApiSuccess<EntityResponse>(approveArtworkResponse.body).status).toBe("approved");

    const listArtworkResponse = await request(httpServer).post(`${api}/artworks/${artwork.id}/list`).set(auth(artistToken)).expect(201);
    expect(expectApiSuccess<EntityResponse>(listArtworkResponse.body).status).toBe("listed");

    const keywordSearchResponse = await request(httpServer).get(`${api}/artworks`).query({ q: artworkTitle, culture: "Yoruba", originRegion: "Lagos", priceMax: 300000 }).expect(200);
    const keywordResults = expectApiSuccess<PaginatedResponse<EntityResponse>>(keywordSearchResponse.body);
    expect(keywordResults.items.some((item) => item.id === artwork.id)).toBe(true);

    const detailResponse = await request(httpServer).get(`${api}/artworks/${artwork.id}`).expect(200);
    expect(expectApiSuccess<EntityResponse>(detailResponse.body).id).toBe(artwork.id);

    const artistCannotConfirmPayment = await request(httpServer).post(`${api}/orders/${randomUUID()}/confirm-payment`).set(auth(artistToken)).expect(403);
    expectApiError(artistCannotConfirmPayment.body, "ADMIN_ROLE_REQUIRED");

    const orderResponse = await request(httpServer)
      .post(`${api}/orders`)
      .set({ ...auth(buyerToken), "idempotency-key": `order-${runId}` })
      .send({ artworkIds: [artwork.id], currency: "USD" })
      .expect(201);
    const order = expectApiSuccess<EntityResponse>(orderResponse.body);
    expect(order).toMatchObject({ status: "pending", paymentStatus: "unpaid" });

    const duplicateOrder = await request(httpServer)
      .post(`${api}/orders`)
      .set(auth(buyerToken))
      .send({ artworkIds: [artwork.id], currency: "USD" })
      .expect(409);
    expectApiError(duplicateOrder.body, "ARTWORK_ALREADY_RESERVED_OR_SOLD");

    const confirmPaymentResponse = await request(httpServer)
      .post(`${api}/orders/${order.id}/confirm-payment`)
      .set({ ...auth(adminToken), "idempotency-key": `confirm-${runId}` })
      .expect(201);
    expect(expectApiSuccess<EntityResponse>(confirmPaymentResponse.body)).toMatchObject({ status: "confirmed", paymentStatus: "paid" });

    const buyerOrdersResponse = await request(httpServer).get(`${api}/orders/me`).set(auth(buyerToken)).expect(200);
    expect(expectApiSuccess<EntityResponse[]>(buyerOrdersResponse.body).some((buyerOrder) => buyerOrder.id === order.id)).toBe(true);

    const adminOrdersResponse = await request(httpServer).get(`${api}/orders/admin`).set(auth(adminToken)).expect(200);
    expect(expectApiSuccess<EntityResponse[]>(adminOrdersResponse.body).some((adminOrder) => adminOrder.id === order.id)).toBe(true);

    const completeOrderResponse = await request(httpServer)
      .post(`${api}/orders/${order.id}/complete`)
      .set({ ...auth(adminToken), "idempotency-key": `complete-${runId}` })
      .expect(201);
    expect(expectApiSuccess<EntityResponse>(completeOrderResponse.body)).toMatchObject({ status: "completed", paymentStatus: "paid" });

    const intelligenceRunResponse = await request(httpServer).post(`${api}/intelligence/admin/runs`).set(auth(adminToken)).expect(201);
    expect(expectApiSuccess<IntelligenceRunResponse>(intelligenceRunResponse.body).status).toBe("completed");

    const pricingSuggestionResponse = await request(httpServer).get(`${api}/intelligence/artworks/${artwork.id}/pricing-suggestion`).set(auth(artistToken)).expect(200);
    const pricingSuggestion = expectApiSuccess<PricingSuggestionResponse>(pricingSuggestionResponse.body);
    expect(pricingSuggestion.artworkId).toBe(artwork.id);
    expect(pricingSuggestion.suggestedMinAmount).toBeGreaterThan(0);
    expect(pricingSuggestion.suggestedMaxAmount).toBeGreaterThanOrEqual(pricingSuggestion.suggestedMinAmount);

    const artistIntelligenceResponse = await request(httpServer).get(`${api}/intelligence/artists/me/overview`).set(auth(artistToken)).expect(200);
    const artistIntelligence = expectApiSuccess<ArtistIntelligenceResponse>(artistIntelligenceResponse.body);
    expect(artistIntelligence.performance).toBeTruthy();
    expect(artistIntelligence.pricingSuggestions.some((suggestion) => suggestion.artworkId === artwork.id)).toBe(true);

    const trendingResponse = await request(httpServer).get(`${api}/intelligence/marketplace/trending`).expect(200);
    expect(expectApiSuccess<Array<{ categoryName?: string; demandLevel: string }>>(trendingResponse.body).length).toBeGreaterThan(0);

    const intelligenceHealthResponse = await request(httpServer).get(`${api}/intelligence/admin/health`).set(auth(adminToken)).expect(200);
    const intelligenceHealth = expectApiSuccess<IntelligenceHealthResponse>(intelligenceHealthResponse.body);
    expect(intelligenceHealth.latestRun?.status).toBe("completed");
    expect(intelligenceHealth.demandSignals).toBeGreaterThan(0);
    expect(intelligenceHealth.pricingSuggestions).toBeGreaterThan(0);

    const suspendBuyerResponse = await request(httpServer).patch(`${api}/users/${buyer.id}/status`).set(auth(adminToken)).send({ status: "suspended" }).expect(200);
    expect(expectApiSuccess<EntityResponse>(suspendBuyerResponse.body).status).toBe("suspended");

    const usersResponse = await request(httpServer).get(`${api}/users`).set(auth(adminToken)).expect(200);
    expect(expectApiSuccess<EntityResponse[]>(usersResponse.body).some((user) => user.id === buyer.id)).toBe(true);

    const publicSearchAfterSale = await request(httpServer).get(`${api}/artworks`).query({ q: artworkTitle }).expect(200);
    expect(expectApiSuccess<PaginatedResponse<EntityResponse>>(publicSearchAfterSale.body).items.some((item) => item.id === artwork.id)).toBe(false);

    const requiredActions = [
      AuditAction.UserRegistered,
      AuditAction.WalletLinked,
      AuditAction.WalletUnlinked,
      AuditAction.ArtistProfileCreated,
      AuditAction.ArtistVerified,
      AuditAction.ArtworkCreated,
      AuditAction.ArtworkSubmittedForReview,
      AuditAction.ArtworkApproved,
      AuditAction.ArtworkListed,
      AuditAction.OrderCreated,
      AuditAction.PaymentConfirmed,
      AuditAction.OrderCompleted,
      AuditAction.UserStatusUpdated,
    ];
    const auditRows = await dataSource.query(
      `SELECT action FROM audit_logs WHERE action = ANY($1::text[]) AND created_at > now() - interval '10 minutes'`,
      [requiredActions],
    );
    const auditedActions = new Set((auditRows as Array<{ action: string }>).map((row) => row.action));
    for (const action of requiredActions) {
      expect(auditedActions.has(action)).toBe(true);
    }

    const outboxRows = await dataSource.query(`SELECT COUNT(*)::int AS count FROM outbox_events WHERE created_at > now() - interval '10 minutes'`);
    expect(Number((outboxRows as Array<{ count: number }>)[0]?.count ?? 0)).toBeGreaterThan(0);
  }, 120000);
});
