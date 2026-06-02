import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Pool, PoolClient } from "pg";
import { OutboxHandlers } from "./outbox-handlers";
import type { OutboxEventRecord } from "./outbox-event.types";

const batchSize = 25;
const pollIntervalMs = 5_000;
const maxAttempts = 5;
const stuckProcessingLockMs = 10 * 60 * 1000;

@Injectable()
export class OutboxConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxConsumerService.name);
  private readonly pool: Pool;
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    configService: ConfigService,
    private readonly handlers: OutboxHandlers,
  ) {
    this.pool = new Pool({ connectionString: configService.getOrThrow<string>("DATABASE_URL") });
    this.autostart = configService.get<string>("OUTBOX_CONSUMER_AUTOSTART", "true") !== "false";
  }

  private readonly autostart: boolean;

  onModuleInit(): void {
    if (!this.autostart) {
      return;
    }

    this.timer = setInterval(() => {
      void this.processBatch();
    }, pollIntervalMs);
    void this.processBatch();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
    }
    await this.pool.end();
  }

  async processBatch(): Promise<number> {
    if (this.running) {
      return 0;
    }

    this.running = true;
    const client = await this.pool.connect();

    try {
      const events = await this.claimBatch(client);

      for (const event of events) {
        await this.processEvent(event);
      }

      return events.length;
    } finally {
      client.release();
      this.running = false;
    }
  }

  private async claimBatch(client: PoolClient): Promise<OutboxEventRecord[]> {
    await client.query("BEGIN");

    try {
      await this.recoverStuckProcessing(client);
      const result = await client.query<OutboxEventRecord>(
        `
          WITH claimed AS (
            SELECT id
            FROM outbox_events
            WHERE status IN ('pending', 'failed')
              AND attempts < $1
              AND available_at <= now()
            ORDER BY created_at ASC
            LIMIT $2
            FOR UPDATE SKIP LOCKED
          )
          UPDATE outbox_events events
          SET status = 'processing',
              locked_at = now(),
              attempts = events.attempts + 1,
              last_error = NULL
          FROM claimed
          WHERE events.id = claimed.id
          RETURNING events.id, events.name, events.payload, events.actor_id, events.request_id,
                    events.correlation_id, events.status, events.attempts
        `,
        [maxAttempts, batchSize],
      );
      await client.query("COMMIT");
      return result.rows;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }

  private async recoverStuckProcessing(client: PoolClient): Promise<void> {
    await client.query(
      `
        UPDATE outbox_events
        SET status = 'failed',
            locked_at = NULL,
            last_error = COALESCE(last_error, 'processing lock expired'),
            available_at = now()
        WHERE status = 'processing'
          AND locked_at < now() - ($1 || ' milliseconds')::interval
      `,
      [stuckProcessingLockMs],
    );
  }

  private async processEvent(event: OutboxEventRecord): Promise<void> {
    try {
      await this.handlers.handle(event);
      await this.pool.query(
        `
          UPDATE outbox_events
          SET status = 'published',
              published_at = now(),
              locked_at = NULL,
              last_error = NULL
          WHERE id = $1 AND status = 'processing'
        `,
        [event.id],
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const retryDelaySeconds = Math.min(300, 2 ** Math.max(event.attempts, 1));

      await this.pool.query(
        `
          UPDATE outbox_events
          SET status = 'failed',
              locked_at = NULL,
              last_error = $2,
              available_at = now() + ($3 || ' seconds')::interval
          WHERE id = $1 AND status = 'processing'
        `,
        [event.id, message, retryDelaySeconds],
      );
      this.logger.error({
        message: "outbox event failed",
        eventId: event.id,
        eventName: event.name,
        requestId: event.request_id,
        correlationId: event.correlation_id,
        error: message,
      });
    }
  }
}
