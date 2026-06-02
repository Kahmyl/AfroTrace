import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import type { Queue } from "bullmq";

const monitoredQueueNames = ["artwork-ai", "search-index", "blockchain", "payment", "intelligence", "notification", "verification"] as const;

export type QueueSummary = {
  name: string;
  waiting: number;
  active: number;
  delayed: number;
  completed: number;
  failed: number;
  paused: number;
};

@Injectable()
export class OpsMonitoringService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectQueue("artwork-ai") private readonly artworkAiQueue: Queue,
    @InjectQueue("search-index") private readonly searchIndexQueue: Queue,
    @InjectQueue("blockchain") private readonly blockchainQueue: Queue,
    @InjectQueue("payment") private readonly paymentQueue: Queue,
    @InjectQueue("intelligence") private readonly intelligenceQueue: Queue,
    @InjectQueue("notification") private readonly notificationQueue: Queue,
    @InjectQueue("verification") private readonly verificationQueue: Queue,
  ) {}

  async getQueueSummaries(): Promise<QueueSummary[]> {
    return Promise.all(
      this.queues().map(async ({ name, queue }) => {
        const counts = await queue.getJobCounts("waiting", "active", "delayed", "completed", "failed", "paused");
        return {
          name,
          waiting: counts.waiting ?? 0,
          active: counts.active ?? 0,
          delayed: counts.delayed ?? 0,
          completed: counts.completed ?? 0,
          failed: counts.failed ?? 0,
          paused: counts.paused ?? 0,
        };
      }),
    );
  }

  async getOutboxSummary() {
    const rows = await this.dataSource.query(`
      SELECT status, COUNT(*)::integer AS count, COALESCE(MAX(attempts), 0)::integer AS max_attempts
      FROM outbox_events
      GROUP BY status
    `);
    const stuckRows = await this.dataSource.query(`
      SELECT COUNT(*)::integer AS count
      FROM outbox_events
      WHERE status = 'processing' AND locked_at < now() - interval '10 minutes'
    `);
    const oldestPendingRows = await this.dataSource.query(`
      SELECT EXTRACT(EPOCH FROM (now() - MIN(created_at)))::integer AS seconds
      FROM outbox_events
      WHERE status IN ('pending', 'failed')
    `);

    return {
      statuses: rows,
      stuckProcessing: stuckRows[0]?.count ?? 0,
      oldestPendingAgeSeconds: oldestPendingRows[0]?.seconds ?? 0,
    };
  }

  async getPrometheusMetrics(): Promise<Record<string, number>> {
    const queues = await this.getQueueSummaries();
    const outbox = await this.getOutboxSummary();
    const txRows = await this.dataSource.query(`
      SELECT status, COUNT(*)::integer AS count
      FROM blockchain_transactions
      GROUP BY status
    `);
    const metrics: Record<string, number> = {
      afrotrace_outbox_stuck_processing: Number(outbox.stuckProcessing ?? 0),
      afrotrace_outbox_oldest_pending_age_seconds: Number(outbox.oldestPendingAgeSeconds ?? 0),
    };

    for (const queue of queues) {
      const label = queue.name.replace(/-/g, "_");
      metrics[`afrotrace_queue_${label}_waiting`] = queue.waiting;
      metrics[`afrotrace_queue_${label}_active`] = queue.active;
      metrics[`afrotrace_queue_${label}_failed`] = queue.failed;
      metrics[`afrotrace_queue_${label}_delayed`] = queue.delayed;
    }

    for (const row of txRows as Array<{ status: string; count: number }>) {
      metrics[`afrotrace_blockchain_transactions_${row.status.replace(/[^a-zA-Z0-9_]/g, "_")}`] = Number(row.count);
    }

    return metrics;
  }

  private queues(): Array<{ name: (typeof monitoredQueueNames)[number]; queue: Queue }> {
    return [
      { name: "artwork-ai", queue: this.artworkAiQueue },
      { name: "search-index", queue: this.searchIndexQueue },
      { name: "blockchain", queue: this.blockchainQueue },
      { name: "payment", queue: this.paymentQueue },
      { name: "intelligence", queue: this.intelligenceQueue },
      { name: "notification", queue: this.notificationQueue },
      { name: "verification", queue: this.verificationQueue },
    ];
  }
}

export const opsQueueRegistrations = monitoredQueueNames.map((name) => ({ name }));
