import { z } from "zod";

const optionalSecretSchema = z.string().optional();
const booleanStringSchema = z.preprocess((value) => {
  if (value === undefined) return undefined;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.toLowerCase() === "true";
  return value;
}, z.boolean());

export const environmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  CLOUDINARY_CLOUD_NAME: optionalSecretSchema,
  CLOUDINARY_API_KEY: optionalSecretSchema,
  CLOUDINARY_API_SECRET: optionalSecretSchema,
  JWT_SECRET: z.string().min(8),
  JWT_ACCESS_TOKEN_TTL: z.string().default("15m"),
  JWT_REFRESH_TOKEN_TTL: z.string().default("30d"),
  BLOCKCHAIN_RPC_URL: z.string().url(),
  BLOCKCHAIN_CHAIN_ID: z.coerce.number().int().positive().optional(),
  BLOCKCHAIN_PRIVATE_KEY: optionalSecretSchema,
  CONTRACT_ADDRESS: optionalSecretSchema,
  AI_SERVICE_URL: z.string().url(),
  CORS_ORIGINS: z.string().default("http://localhost:5175,http://localhost:5174,http://localhost:5173"),
  PORT: z.coerce.number().int().positive().default(3000),
  RATE_LIMIT_TTL_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_DEFAULT: z.coerce.number().int().positive().default(300),
  RATE_LIMIT_AUTH: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_ADMIN: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_MUTATION: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_WALLET: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_BLOCKCHAIN: z.coerce.number().int().positive().default(20),
  METRICS_ENABLED: booleanStringSchema.default(false),
  METRICS_TOKEN: optionalSecretSchema,
  OTEL_SERVICE_NAME: z.string().default("afrotrace-api"),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().optional(),
  OTEL_ENABLED: booleanStringSchema.default(false),
  BACKUP_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  BACKUP_DATABASE_URL: z.string().url().optional(),
  PAYMENT_PROVIDER: z.enum(["stripe", "internal_ledger"]).default("internal_ledger"),
  STRIPE_SECRET_KEY: optionalSecretSchema,
  STRIPE_PUBLISHABLE_KEY: optionalSecretSchema,
  STRIPE_WEBHOOK_SECRET: optionalSecretSchema,
  STRIPE_CONNECT_CLIENT_ID: optionalSecretSchema,
  STRIPE_DEFAULT_CURRENCY: z.string().length(3).default("USD"),
  STRIPE_PAYMENT_SUCCESS_URL: z.string().url().optional(),
  STRIPE_PAYMENT_CANCEL_URL: z.string().url().optional(),
  PAYMENT_SETTLEMENT_DELAY_DAYS: z.coerce.number().int().nonnegative().default(process.env.NODE_ENV === "production" ? 7 : 0),
});

export type ApiEnvironment = z.infer<typeof environmentSchema>;

export function validateEnvironment(config: Record<string, unknown>) {
  const result = environmentSchema.safeParse(config);

  if (!result.success) {
    throw new Error(`Invalid API environment: ${result.error.message}`);
  }

  return result.data;
}

export const configuration = () => ({
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  aiServiceUrl: process.env.AI_SERVICE_URL,
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:5175,http://localhost:5174,http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  jwt: {
    accessTokenTtl: process.env.JWT_ACCESS_TOKEN_TTL ?? "15m",
    refreshTokenTtl: process.env.JWT_REFRESH_TOKEN_TTL ?? "30d",
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  blockchain: {
    rpcUrl: process.env.BLOCKCHAIN_RPC_URL,
    chainId: process.env.BLOCKCHAIN_CHAIN_ID ? Number(process.env.BLOCKCHAIN_CHAIN_ID) : undefined,
    privateKey: process.env.BLOCKCHAIN_PRIVATE_KEY,
    contractAddress: process.env.CONTRACT_ADDRESS,
  },
  rateLimit: {
    ttlMs: Number(process.env.RATE_LIMIT_TTL_MS ?? 60_000),
    defaultLimit: Number(process.env.RATE_LIMIT_DEFAULT ?? 300),
    authLimit: Number(process.env.RATE_LIMIT_AUTH ?? 20),
    adminLimit: Number(process.env.RATE_LIMIT_ADMIN ?? 60),
    mutationLimit: Number(process.env.RATE_LIMIT_MUTATION ?? 60),
    walletLimit: Number(process.env.RATE_LIMIT_WALLET ?? 30),
    blockchainLimit: Number(process.env.RATE_LIMIT_BLOCKCHAIN ?? 20),
  },
  metrics: {
    enabled: process.env.METRICS_ENABLED === "true",
    token: process.env.METRICS_TOKEN,
  },
  otel: {
    serviceName: process.env.OTEL_SERVICE_NAME ?? "afrotrace-api",
    exporterEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    enabled: process.env.OTEL_ENABLED === "true",
  },
  backup: {
    retentionDays: Number(process.env.BACKUP_RETENTION_DAYS ?? 30),
    databaseUrl: process.env.BACKUP_DATABASE_URL,
  },
  payment: {
    provider: process.env.PAYMENT_PROVIDER ?? "internal_ledger",
    stripeSecretKey: process.env.STRIPE_SECRET_KEY,
    stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    stripeConnectClientId: process.env.STRIPE_CONNECT_CLIENT_ID,
    stripeDefaultCurrency: process.env.STRIPE_DEFAULT_CURRENCY ?? "USD",
    stripePaymentSuccessUrl: process.env.STRIPE_PAYMENT_SUCCESS_URL,
    stripePaymentCancelUrl: process.env.STRIPE_PAYMENT_CANCEL_URL,
    settlementDelayDays: Number(process.env.PAYMENT_SETTLEMENT_DELAY_DAYS ?? (process.env.NODE_ENV === "production" ? 7 : 0)),
  },
});
