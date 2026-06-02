import { z } from "zod";

export const workerEnvironmentSchema = z.object({
  REDIS_URL: z.string().url(),
  DATABASE_URL: z.string().url(),
  AI_SERVICE_URL: z.string().url().optional(),
  BLOCKCHAIN_RPC_URL: z.string().url().optional(),
  CONTRACT_ADDRESS: z.string().optional(),
  OUTBOX_CONSUMER_AUTOSTART: z.string().optional(),
  PAYMENT_PROVIDER: z.enum(["stripe", "internal_ledger"]).default("internal_ledger"),
  STRIPE_SECRET_KEY: z.string().optional(),
  PAYMENT_SETTLEMENT_DELAY_DAYS: z.coerce.number().int().nonnegative().default(process.env.NODE_ENV === "production" ? 7 : 0),
});

export function validateWorkerEnvironment(config: Record<string, unknown>) {
  const result = workerEnvironmentSchema.safeParse(config);

  if (!result.success) {
    throw new Error(`Invalid worker environment: ${result.error.message}`);
  }

  return result.data;
}
