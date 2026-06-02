export type UserRole = "buyer" | "artist" | "admin";

export type AuthUser = {
  id: string;
  email: string;
  role: UserRole;
  status?: string;
  firstName?: string;
  lastName?: string;
  walletAddress?: string | null;
};

export type ApiArtistProfile = {
  id: string;
  userId: string;
  displayName: string;
  bio?: string | null;
  country?: string | null;
  region?: string | null;
  specialty?: string | null;
  verificationStatus?: string;
};

export type LoginResult = {
  accessToken: string;
  user: AuthUser;
};

export type ApiArtworkMedia = {
  id: string;
  cloudinaryPublicId?: string;
  secureUrl?: string;
  thumbnailUrl?: string | null;
  format?: string;
  width?: number;
  height?: number;
  resourceType?: string;
  isPrimary?: boolean;
  position?: number;
};

export type ApiArtworkCategoryMap = {
  category?: {
    id: string;
    name: string;
    slug?: string;
  };
};

export type ApiArtwork = {
  id: string;
  title: string;
  description?: string | null;
  story?: string | null;
  priceAmount: number;
  priceCurrency: string;
  status?: string;
  mintStatus?: string;
  provenanceStatus?: string;
  currentOwnerWalletAddress?: string | null;
  originCountry?: string | null;
  originRegion?: string | null;
  culture?: string | null;
  materials?: string | null;
  yearCreated?: number | null;
  createdAt?: string;
  artist?: {
    id: string;
    displayName?: string;
    country?: string | null;
    region?: string | null;
    verificationStatus?: string;
  };
  media?: ApiArtworkMedia[];
  categoryMaps?: ApiArtworkCategoryMap[];
  similarity?: number;
  recommendationScore?: number;
  recommendationReason?: string | null;
};

export type AdminArtworkVerificationSummary = ApiArtworkVerificationSummary;

export type ApiArtworkAiMetadata = {
  id: string;
  artworkId: string;
  tags: string[];
  themes: string[];
  materials: string[];
  style?: string | null;
  cultureHints?: string[];
  suggestedDescription?: string | null;
  confidenceScore?: string | null;
  model?: string | null;
  status: string;
};

export type ApiProvenanceRecord = {
  id: string;
  artworkId?: string | null;
  eventType: string;
  actorUserId?: string | null;
  actorRole?: string | null;
  eventData?: Record<string, unknown>;
  previousRecordHash?: string | null;
  recordHash: string;
  createdAt: string;
};

export type ApiMintIntent = {
  id: string;
  mintIntentId: string;
  status: string;
  chainId: number;
  contractAddress: string;
  functionName: "mintArtwork";
  args: [string, string, string, `0x${string}`, number];
  metadataHash: string;
  metadataUri: string;
};

export type ApiOnChainProof = {
  minted: boolean;
  nft: {
    id: string;
    artworkId: string;
    chainId: number;
    contractAddress: string;
    tokenId?: string | null;
    creatorWalletAddress: string;
    currentOwnerWalletAddress?: string | null;
    metadataUri: string;
    metadataHash: string;
    royaltyBps: number;
    mintTxHash?: string | null;
    mintStatus: string;
    mintedAt?: string | null;
  } | null;
};

export type ApiArtworkVerificationSummary = {
  artwork?: ApiArtwork | null;
  verification?: {
    id: string;
    artworkId: string;
    status: string;
    verificationScore?: string | null;
    rejectionReason?: string | null;
    adminNotes?: string | null;
  } | null;
  metadataValidation?: {
    titleValid?: boolean;
    descriptionValid?: boolean;
    categoryValid?: boolean;
    imageValid?: boolean;
    priceValid?: boolean;
    culturalClaimsReviewed?: boolean;
    aiMetadataReviewed?: boolean;
    validationErrors?: string[];
  } | null;
  imageHashes?: Array<{ id: string; sha256Hash: string; perceptualHash?: string | null; imageUrl: string }>;
  duplicateCheck?: { id: string; status: string; matchedArtworks?: Array<Record<string, unknown>> } | null;
  provenance?: ApiProvenanceRecord[];
  checks?: {
    metadataValid?: boolean;
    imageHashValid?: boolean;
    duplicateCheckPassed?: boolean;
    artistVerified?: boolean;
    score?: number;
    canApprove?: boolean;
    requirements?: Array<{ code: string; label: string; passed: boolean; details?: string[] }>;
    blockingReasons?: string[];
  } & Record<string, unknown>;
};

export type ApiOrder = {
  id: string;
  buyerId: string;
  orderNumber: string;
  status: string;
  subtotalAmount: number;
  platformFeeAmount: number;
  totalAmount: number;
  currency: string;
  paymentStatus: string;
  settlementStatus?: string;
  transferStatus?: string;
  createdAt?: string;
  buyer?: AuthUser;
  items?: Array<{
    id: string;
    artworkId: string;
    listingId?: string | null;
    sellerUserId?: string | null;
    listingType?: string;
    unitPriceAmount: number;
    platformFeeAmount?: number;
    royaltyBps?: number;
    royaltyAmount?: number;
    sellerPayoutAmount?: number;
    currency: string;
    artwork?: ApiArtwork;
    listing?: ApiSaleListing | null;
    seller?: AuthUser | null;
  }>;
};

export type ApiSaleListing = {
  id: string;
  artworkId: string;
  sellerUserId: string;
  type: "primary" | "resale";
  status: "active" | "reserved" | "sold" | "cancelled";
  priceAmount: number;
  priceCurrency: string;
  sellerWalletAddress?: string | null;
  royaltyBps: number;
  createdAt?: string;
  artwork?: ApiArtwork;
  seller?: AuthUser;
};

export type ApiPayment = {
  id: string;
  orderId: string;
  buyerId: string;
  provider: string;
  status: string;
  amount: number;
  currency: string;
  providerPaymentIntentId?: string | null;
  providerStatus?: string | null;
  paidAt?: string | null;
};

export type ApiPaymentIntent = {
  clientSecret: string | null;
  publishableKey?: string;
  paymentId: string;
  provider: string;
  providerPaymentIntentId?: string | null;
  providerStatus?: string | null;
};

export type ApiLedgerEntry = {
  id: string;
  groupId: string;
  orderId: string;
  paymentId?: string | null;
  type: string;
  accountKey: string;
  amount: number;
  currency: string;
};

export type ApiPayout = {
  id: string;
  orderId: string;
  paymentId?: string | null;
  recipientUserId: string;
  type: string;
  status: string;
  amount: number;
  currency: string;
};

export type ApiPayoutAccount = {
  id: string;
  userId: string;
  provider: string;
  providerAccountId: string;
  status: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue?: string[];
};

export type ApiConnectOnboardingLink = {
  url: string;
  expiresAt: number;
};

export type ApiRoyaltyEvent = {
  id: string;
  orderId: string;
  artworkId: string;
  artistId: string;
  royaltyBps: number;
  saleAmount: number;
  royaltyAmount: number;
  currency: string;
  status: string;
};

export type ApiPricingSuggestion = {
  id: string;
  artworkId: string;
  suggestedMinAmount: number;
  suggestedMaxAmount: number;
  currency: string;
  confidence: "low" | "medium" | "high";
  reasonCodes: string[];
  comparableListings: Array<{ artworkId: string; title: string; priceAmount: number; currency: string; soldAt?: string | null }>;
  comparableSales: Array<{ artworkId: string; title: string; priceAmount: number; currency: string; soldAt?: string | null }>;
  algorithm: string;
  sourceWindowStart: string;
  sourceWindowEnd: string;
  generatedAt: string;
};

export type ApiDemandForecast = {
  id: string;
  categoryId?: string | null;
  categoryName?: string | null;
  demandLevel: "low" | "medium" | "high";
  trendDirection: "down" | "flat" | "up";
  searchCount: number;
  listingCount: number;
  soldCount: number;
  score: number;
  generatedAt: string;
};

export type ApiTrendingCategory = ApiDemandForecast & { rank: number };

export type ApiArtistPerformanceInsight = {
  id: string;
  artistId: string;
  listedCount: number;
  soldCount: number;
  sellThroughRate: number;
  averageSaleAmount: number;
  resaleCount: number;
  royaltyAmount: number;
  currency: string;
  demandLevel: "low" | "medium" | "high";
  topCategories: string[];
  generatedAt: string;
};

export type ApiBuyerBehaviorSignal = {
  id: string;
  segmentKey: string;
  searchCount: number;
  orderCount: number;
  conversionRate: number;
  demandLevel: "low" | "medium" | "high";
  generatedAt: string;
};

export type ApiMarketplaceAnomalySignal = {
  id: string;
  signalType: string;
  subjectType: string;
  subjectId?: string | null;
  severity: "low" | "medium" | "high";
  status: "open" | "reviewing" | "dismissed" | "resolved";
  score: number;
  reasonCodes: string[];
  evidence: Record<string, unknown>;
  detectedAt: string;
};

export type ApiIntelligenceRun = {
  id: string;
  runType: string;
  status: "queued" | "processing" | "completed" | "failed";
  metadata: Record<string, unknown>;
  lastError?: string | null;
  createdAt: string;
};

export type ApiArtistIntelligenceOverview = {
  performance: ApiArtistPerformanceInsight | null;
  pricingSuggestions: ApiPricingSuggestion[];
  buyerSignals: ApiBuyerBehaviorSignal[];
};

export type ApiIntelligenceHealth = {
  latestRun: ApiIntelligenceRun | null;
  openAnomalies: number;
  highSeverityAnomalies: number;
  demandSignals: number;
  pricingSuggestions: number;
};

export type Paginated<T> = {
  items: T[];
  meta: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

export type ListArtworksParams = {
  page?: number;
  limit?: number;
  q?: string;
  culture?: string;
  originRegion?: string;
  priceMin?: number;
  priceMax?: number;
  sort?: "newest" | "oldest" | "price_low_to_high" | "price_high_to_low";
};

export type ApiUser = AuthUser & { createdAt?: string };

export type CloudinarySignature = {
  cloudName: string;
  apiKey: string;
  folder: string;
  timestamp: number;
  signature: string;
  uploadUrl: string;
};

export type CloudinaryUploadResult = {
  public_id: string;
  secure_url: string;
  thumbnail_url?: string;
  format: string;
  width: number;
  height: number;
  resource_type: string;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api/v1";
const TOKEN_STORAGE_KEY = "afrotrace.auth.token";

type RequestOptions = RequestInit & {
  token?: string | null;
};

export class ApiRequestError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.payload = payload;
  }
}

export function isUnauthorizedError(error: unknown) {
  return error instanceof ApiRequestError && error.status === 401;
}

function unwrapApiResponse<T>(payload: unknown): T {
  if (payload && typeof payload === "object" && "success" in payload && "data" in payload) {
    return (payload as { data: T }).data;
  }

  return payload as T;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "message" in payload
        ? String((payload as { message: unknown }).message)
        : payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: { message?: unknown } }).error?.message === "string"
          ? String((payload as { error: { message: string } }).error.message)
        : `Request failed with status ${response.status}`;
    throw new ApiRequestError(message, response.status, payload);
  }

  return unwrapApiResponse<T>(payload);
}

function toQueryString(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  }

  const value = query.toString();
  return value ? `?${value}` : "";
}

export const api = {
  tokenStorageKey: TOKEN_STORAGE_KEY,

  listArtworks(params: ListArtworksParams) {
    return request<Paginated<ApiArtwork>>(`/artworks${toQueryString(params)}`);
  },

  searchArtworks(params: ListArtworksParams & { q: string }) {
    return request<Paginated<ApiArtwork>>(`/search/artworks${toQueryString(params)}`);
  },

  visualSearch(input: { imageUrl: string; limit?: number; culture?: string; originCountry?: string; priceMax?: number }) {
    return request<Paginated<ApiArtwork>>("/search/visual", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  getArtwork(id: string) {
    return request<ApiArtwork>(`/artworks/${id}`);
  },

  getSimilarArtworks(id: string) {
    return request<ApiArtwork[]>(`/artworks/${id}/similar`);
  },

  listListings() {
    return request<ApiSaleListing[]>("/listings");
  },

  getProvenance(id: string) {
    return request<ApiProvenanceRecord[]>(`/artworks/${id}/provenance`);
  },

  getOnChainProof(id: string) {
    return request<ApiOnChainProof>(`/blockchain/artworks/${id}/on-chain-proof`);
  },

  getArtworkAiMetadata(token: string, id: string) {
    return request<ApiArtworkAiMetadata | null>(`/artworks/${id}/ai-metadata`, { token });
  },

  artistIntelligenceOverview(token: string) {
    return request<ApiArtistIntelligenceOverview>("/intelligence/artists/me/overview", { token });
  },

  artworkPricingSuggestion(token: string, artworkId: string) {
    return request<ApiPricingSuggestion>(`/intelligence/artworks/${artworkId}/pricing-suggestion`, { token });
  },

  marketplaceTrending() {
    return request<ApiTrendingCategory[]>("/intelligence/marketplace/trending");
  },

  marketplaceDemand() {
    return request<ApiDemandForecast[]>("/intelligence/marketplace/demand");
  },

  intelligenceHealth(token: string) {
    return request<ApiIntelligenceHealth>("/intelligence/admin/health", { token });
  },

  intelligenceAnomalies(token: string) {
    return request<ApiMarketplaceAnomalySignal[]>("/intelligence/admin/anomalies", { token });
  },

  runIntelligenceRefresh(token: string) {
    return request<ApiIntelligenceRun>("/intelligence/admin/runs", { method: "POST", token });
  },

  login(email: string, password: string) {
    return request<LoginResult>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  register(input: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    role: UserRole;
  }) {
    return request<AuthUser>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  myArtistProfile(token: string) {
    return request<ApiArtistProfile | null>("/artists/profile/me", { token });
  },

  createArtistProfile(token: string, input: Partial<ApiArtistProfile> & { displayName: string }) {
    return request<ApiArtistProfile>("/artists/profile", {
      method: "POST",
      token,
      body: JSON.stringify(input),
    });
  },

  updateArtistProfile(token: string, profileId: string, input: Partial<ApiArtistProfile>) {
    return request<ApiArtistProfile>(`/artists/profiles/${profileId}`, {
      method: "PATCH",
      token,
      body: JSON.stringify(input),
    });
  },

  myArtworks(token: string) {
    return request<Paginated<ApiArtwork>>("/artworks/me/list", { token });
  },

  adminArtworks(token: string, params: ListArtworksParams = { page: 1, limit: 100 }) {
    return request<Paginated<ApiArtwork>>(`/artworks/me/list${toQueryString(params)}`, { token });
  },

  createCloudinarySignature(token: string) {
    return request<CloudinarySignature>("/storage/cloudinary/signature", { method: "POST", token });
  },

  createVisualSearchSignature() {
    return request<CloudinarySignature>("/storage/cloudinary/visual-search-signature", { method: "POST" });
  },

  async uploadArtworkMedia(token: string, file: File): Promise<Omit<ApiArtworkMedia, "id"> & { cloudinaryPublicId: string; secureUrl: string; format: string; width: number; height: number; resourceType: string; position: number }> {
    const signedUpload = await this.createCloudinarySignature(token);
    const formData = new FormData();
    formData.set("file", file);
    formData.set("api_key", signedUpload.apiKey);
    formData.set("timestamp", String(signedUpload.timestamp));
    formData.set("signature", signedUpload.signature);
    formData.set("folder", signedUpload.folder);

    const response = await fetch(signedUpload.uploadUrl, {
      method: "POST",
      body: formData,
    });
    const payload = (await response.json()) as CloudinaryUploadResult & { error?: { message?: string } };

    if (!response.ok) {
      throw new Error(payload.error?.message ?? `Cloudinary upload failed with status ${response.status}`);
    }

    return {
      cloudinaryPublicId: payload.public_id,
      secureUrl: payload.secure_url,
      thumbnailUrl: payload.secure_url,
      format: payload.format,
      width: payload.width,
      height: payload.height,
      resourceType: payload.resource_type,
      position: 0,
      isPrimary: true,
    };
  },

  async uploadVisualSearchImage(file: File): Promise<string> {
    const signedUpload = await this.createVisualSearchSignature();
    const formData = new FormData();
    formData.set("file", file);
    formData.set("api_key", signedUpload.apiKey);
    formData.set("timestamp", String(signedUpload.timestamp));
    formData.set("signature", signedUpload.signature);
    formData.set("folder", signedUpload.folder);

    const response = await fetch(signedUpload.uploadUrl, {
      method: "POST",
      body: formData,
    });
    const payload = (await response.json()) as CloudinaryUploadResult & { error?: { message?: string } };

    if (!response.ok) {
      throw new Error(payload.error?.message ?? `Cloudinary upload failed with status ${response.status}`);
    }

    return payload.secure_url;
  },

  createArtwork(token: string, input: {
    title: string;
    description?: string;
    story?: string;
    priceAmount: number;
    priceCurrency: string;
    originCountry?: string;
    originRegion?: string;
    culture?: string;
    materials?: string;
    yearCreated?: number;
    media?: Array<Omit<ApiArtworkMedia, "id"> & { cloudinaryPublicId: string; format: string; width: number; height: number; resourceType: string; position: number }>;
  }) {
    return request<ApiArtwork>("/artworks", {
      method: "POST",
      token,
      body: JSON.stringify(input),
    });
  },

  submitArtwork(token: string, artworkId: string) {
    return request<ApiArtwork>(`/artworks/${artworkId}/submit-review`, { method: "POST", token });
  },

  submitArtworkVerification(token: string, artworkId: string) {
    return request<ApiArtworkVerificationSummary>(`/artworks/${artworkId}/verification/submit`, { method: "POST", token });
  },

  getArtworkVerification(token: string, artworkId: string) {
    return request<ApiArtworkVerificationSummary>(`/artworks/${artworkId}/verification`, { token });
  },

  listArtwork(token: string, artworkId: string) {
    return request<ApiArtwork>(`/artworks/${artworkId}/list`, { method: "POST", token });
  },

  createMintIntent(token: string, artworkId: string, input: { chainId?: number; royaltyBps?: number } = {}) {
    return request<ApiMintIntent>(`/blockchain/artworks/${artworkId}/mint-intents`, {
      method: "POST",
      token,
      body: JSON.stringify(input),
    });
  },

  mintArtworkAsPlatform(token: string, artworkId: string, input: { chainId?: number; royaltyBps?: number } = {}) {
    return request<{ mintIntentId: string; txHash: string; status: string; chainId: number; contractAddress: string }>(`/blockchain/artworks/${artworkId}/mint`, {
      method: "POST",
      token,
      body: JSON.stringify(input),
    });
  },

  submitMintTransaction(token: string, mintIntentId: string, txHash: string) {
    return request<{ status: string; txHash: string }>(`/blockchain/mint-intents/${mintIntentId}/submit-transaction`, {
      method: "POST",
      token,
      body: JSON.stringify({ txHash }),
    });
  },

  walletNonce(token: string, walletAddress: string) {
    return request<{ walletAddress: string; nonce: string; message: string }>("/wallets/nonce", {
      method: "POST",
      token,
      body: JSON.stringify({ walletAddress }),
    });
  },

  verifyWallet(token: string, input: { walletAddress: string; nonce: string; message: string; signature: string }) {
    return request<{ linked: true; walletAddress: string }>("/wallets/verify", {
      method: "POST",
      token,
      body: JSON.stringify(input),
    });
  },

  unlinkWallet(token: string) {
    return request<{ unlinked: true; walletAddress: string }>("/wallets/unlink", { method: "DELETE", token });
  },

  createOrder(token: string, artworkIds: string[], listingIds?: string[]) {
    return request<ApiOrder>("/orders", {
      method: "POST",
      token,
      headers: { "idempotency-key": `web-order-${Date.now()}` },
      body: JSON.stringify({ artworkIds, listingIds, currency: "USD" }),
    });
  },

  createOrderFromListings(token: string, listingIds: string[]) {
    return request<ApiOrder>("/orders", {
      method: "POST",
      token,
      headers: { "idempotency-key": `web-order-${Date.now()}` },
      body: JSON.stringify({ listingIds, currency: "USD" }),
    });
  },

  payOrder(token: string, orderId: string) {
    return request<ApiPayment>(`/payments/orders/${orderId}/pay`, {
      method: "POST",
      token,
      headers: { "idempotency-key": `web-pay-${orderId}-${Date.now()}` },
    });
  },

  createPaymentIntent(token: string, orderId: string) {
    return request<ApiPaymentIntent>(`/payments/orders/${orderId}/intent`, {
      method: "POST",
      token,
      headers: { "idempotency-key": `web-stripe-intent-${orderId}-${Date.now()}` },
    });
  },

  createResaleListing(token: string, input: { artworkId: string; priceAmount: number; priceCurrency: string }) {
    return request<ApiSaleListing>("/resales", {
      method: "POST",
      token,
      body: JSON.stringify(input),
    });
  },

  myResaleListings(token: string) {
    return request<ApiSaleListing[]>("/resales/me", { token });
  },

  orderLedger(token: string, orderId: string) {
    return request<ApiLedgerEntry[]>(`/payments/ledger/orders/${orderId}`, { token });
  },

  orderPayouts(token: string, orderId: string) {
    return request<ApiPayout[]>(`/payments/payouts/orders/${orderId}`, { token });
  },

  myPayoutAccount(token: string) {
    return request<ApiPayoutAccount | null>("/payments/connect/accounts/me", { token });
  },

  createPayoutAccount(token: string) {
    return request<ApiPayoutAccount>("/payments/connect/accounts", { method: "POST", token });
  },

  createPayoutOnboardingLink(token: string, payoutAccountId: string) {
    return request<ApiConnectOnboardingLink>(`/payments/connect/accounts/${payoutAccountId}/onboarding-link`, { method: "POST", token });
  },

  orderRoyalties(token: string, orderId: string) {
    return request<ApiRoyaltyEvent[]>(`/royalties/orders/${orderId}`, { token });
  },

  myOrders(token: string) {
    return request<ApiOrder[]>("/orders/me", { token });
  },

  adminOrders(token: string) {
    return request<ApiOrder[]>("/orders/admin", { token });
  },

  pendingArtists(token: string) {
    return request<ApiArtistProfile[]>("/artists/pending", { token });
  },

  verifyArtist(token: string, profileId: string) {
    return request<ApiArtistProfile>(`/artists/profiles/${profileId}/verify`, { method: "POST", token });
  },

  approveArtistVerification(token: string, profileId: string) {
    return request(`/admin/artists/${profileId}/verification/approve`, { method: "POST", token, body: JSON.stringify({ notes: "Approved from admin dashboard." }) });
  },

  rejectArtist(token: string, profileId: string, reason: string) {
    return request<ApiArtistProfile>(`/artists/profiles/${profileId}/reject`, {
      method: "POST",
      token,
      body: JSON.stringify({ reason }),
    });
  },

  pendingArtworks(token: string) {
    return request<ApiArtwork[]>("/artworks/pending/review", { token });
  },

  pendingArtworkVerifications(token: string) {
    return request<ApiArtworkVerificationSummary[]>("/admin/artworks/pending-verification", { token });
  },

  approveArtwork(token: string, artworkId: string) {
    return request(`/admin/artworks/${artworkId}/verification/approve`, {
      method: "POST",
      token,
      body: JSON.stringify({ notes: "Approved from admin dashboard." }),
    });
  },

  rejectArtwork(token: string, artworkId: string, reason: string) {
    return request(`/admin/artworks/${artworkId}/verification/reject`, {
      method: "POST",
      token,
      body: JSON.stringify({ reason }),
    });
  },

  flagArtwork(token: string, artworkId: string, reason: string) {
    return request(`/admin/artworks/${artworkId}/verification/flag`, {
      method: "POST",
      token,
      body: JSON.stringify({ reason }),
    });
  },

  clearDuplicateCheck(token: string, artworkId: string) {
    return request(`/admin/artworks/${artworkId}/duplicate-checks/clear`, {
      method: "POST",
      token,
      body: JSON.stringify({ notes: "Duplicate reviewed and cleared from admin dashboard." }),
    });
  },

  users(token: string) {
    return request<ApiUser[]>("/users", { token });
  },

  updateUserStatus(token: string, userId: string, status: "active" | "inactive" | "suspended") {
    return request<ApiUser>(`/users/${userId}/status`, {
      method: "PATCH",
      token,
      body: JSON.stringify({ status }),
    });
  },

  confirmPayment(token: string, orderId: string) {
    return request<ApiOrder>(`/orders/${orderId}/confirm-payment`, {
      method: "POST",
      token,
      headers: { "idempotency-key": `web-confirm-${orderId}-${Date.now()}` },
    });
  },

  completeOrder(token: string, orderId: string) {
    return request<ApiOrder>(`/orders/${orderId}/complete`, {
      method: "POST",
      token,
      headers: { "idempotency-key": `web-complete-${orderId}-${Date.now()}` },
    });
  },
};
