import { z } from "zod";

const optionalSecretSchema = z.string().optional();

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
});
