import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";
import { ConfigService } from "@nestjs/config";
import { Logger, OnModuleDestroy } from "@nestjs/common";
import { Pool } from "pg";
import Stripe from "stripe";
import { instrumentJob } from "../jobs/job-instrumentation";

@Processor("payment")
export class PaymentProcessor extends WorkerHost implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly logger = new Logger(PaymentProcessor.name);
  private readonly provider: string;
  private readonly stripe: any | null;

  constructor(config: ConfigService) {
    super();
    this.pool = new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") });
    this.provider = config.get<string>("PAYMENT_PROVIDER", "internal_ledger");
    const stripeSecretKey = config.get<string>("STRIPE_SECRET_KEY");
    this.stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  async process(job: Job<{ paymentId?: string; orderId?: string }>) {
    return instrumentJob(this.logger, job, async () => {
      if (job.name === "settle-payouts") return this.settlePayouts(job);
      return { processed: true, jobName: job.name };
    });
  }

  private async settlePayouts(job: Job<{ paymentId?: string; orderId?: string }>) {
    const paymentId = job.data.paymentId;
    const orderId = job.data.orderId;
    if (!paymentId || !orderId) throw new Error("paymentId and orderId are required");

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      if (this.provider === "stripe") {
        await this.settleStripePayouts(client, paymentId, orderId);
      } else {
        await client.query(`UPDATE payouts SET status = 'paid', paid_at = COALESCE(paid_at, now()), updated_at = now() WHERE payment_id = $1 AND order_id = $2 AND status = 'pending'`, [paymentId, orderId]);
      }
      await client.query(
        `
          UPDATE royalty_events
          SET status = 'paid', updated_at = now()
          WHERE payment_id = $1 AND order_id = $2 AND status = 'calculated'
        `,
        [paymentId, orderId],
      );
      await client.query("COMMIT");
      return { processed: true, jobName: job.name, paymentId, orderId };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async settleStripePayouts(client: import("pg").PoolClient, paymentId: string, orderId: string) {
    if (!this.stripe) throw new Error("STRIPE_SECRET_KEY is required for Stripe payout settlement.");
    const payouts = (
      await client.query<{
        id: string;
        recipient_user_id: string;
        amount: number;
        currency: string;
        provider_transfer_id: string | null;
      }>(
        `
          SELECT id, recipient_user_id, amount, currency, provider_transfer_id
          FROM payouts
          WHERE payment_id = $1
            AND order_id = $2
            AND status = 'pending'
            AND amount > 0
            AND COALESCE(available_at, now()) <= now()
          FOR UPDATE
        `,
        [paymentId, orderId],
      )
    ).rows;

    for (const payout of payouts) {
      const account = (
        await client.query<{ id: string; provider_account_id: string }>(
          `
            SELECT id, provider_account_id
            FROM payout_accounts
            WHERE user_id = $1
              AND provider = 'stripe'
              AND payouts_enabled = true
            LIMIT 1
          `,
          [payout.recipient_user_id],
        )
      ).rows[0];
      if (!account) {
        await client.query(`UPDATE payouts SET status = 'failed', provider_status = 'missing_connected_account', updated_at = now() WHERE id = $1`, [payout.id]);
        continue;
      }

      const existingTransfer = (
        await client.query<{ provider_transfer_id: string }>(`SELECT provider_transfer_id FROM payout_transfers WHERE payout_id = $1 AND provider_transfer_id IS NOT NULL LIMIT 1`, [payout.id])
      ).rows[0];
      const transferId =
        existingTransfer?.provider_transfer_id ??
        (
          await this.stripe.transfers.create(
            {
              amount: payout.amount,
              currency: payout.currency.toLowerCase(),
              destination: account.provider_account_id,
              transfer_group: `order:${orderId}`,
              metadata: { paymentId, orderId, payoutId: payout.id },
            },
            { idempotencyKey: `payout-transfer:${payout.id}` },
          )
        ).id;

      await client.query(
        `
          INSERT INTO payout_transfers (payout_id, payment_id, payout_account_id, provider, provider_transfer_id, status, amount, currency, metadata)
          VALUES ($1, $2, $3, 'stripe', $4, 'submitted', $5, $6, $7)
          ON CONFLICT (provider_transfer_id) WHERE provider_transfer_id IS NOT NULL
          DO UPDATE SET status = 'submitted', updated_at = now()
        `,
        [payout.id, paymentId, account.id, transferId, payout.amount, payout.currency, { orderId }],
      );
      await client.query(`UPDATE payouts SET status = 'transfer_pending', provider_transfer_id = $1, provider_status = 'submitted', updated_at = now() WHERE id = $2`, [transferId, payout.id]);
    }
  }
}
