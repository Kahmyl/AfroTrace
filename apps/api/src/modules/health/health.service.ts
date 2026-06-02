import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Queue } from "bullmq";
import { DataSource } from "typeorm";

type Probe = {
  status: "ok" | "error" | "skipped";
  latencyMs?: number;
  message?: string;
};

@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    @InjectQueue("blockchain") private readonly blockchainQueue: Queue,
  ) {}

  async getReadiness() {
    const [postgres, redis, blockchainRpc, aiService] = await Promise.all([this.probePostgres(), this.probeRedis(), this.probeBlockchainRpc(), this.probeAiService()]);
    const required = { postgres, redis, blockchainRpc };
    const status = Object.values(required).every((probe) => probe.status === "ok") ? "ok" : "error";

    return {
      status,
      service: "api",
      checks: {
        ...required,
        aiService,
      },
    };
  }

  private async probePostgres(): Promise<Probe> {
    return timeProbe(async () => {
      await this.dataSource.query("SELECT 1");
    });
  }

  private async probeRedis(): Promise<Probe> {
    return timeProbe(async () => {
      await this.blockchainQueue.getJobCounts("waiting");
    });
  }

  private async probeBlockchainRpc(): Promise<Probe> {
    const rpcUrl = this.config.get<string>("blockchain.rpcUrl");
    if (!rpcUrl) return { status: "skipped", message: "BLOCKCHAIN_RPC_URL is not configured." };

    return timeProbe(async () => {
      const response = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new Error(`RPC returned ${response.status}`);
    });
  }

  private async probeAiService(): Promise<Probe> {
    const aiServiceUrl = this.config.get<string>("aiServiceUrl");
    if (!aiServiceUrl) return { status: "skipped", message: "AI_SERVICE_URL is not configured." };

    return timeProbe(async () => {
      const response = await fetch(aiServiceUrl, { method: "GET", signal: AbortSignal.timeout(1_500) });
      if (response.status >= 500) throw new Error(`AI service returned ${response.status}`);
    });
  }
}

async function timeProbe(fn: () => Promise<void>): Promise<Probe> {
  const startedAt = process.hrtime.bigint();
  try {
    await fn();
    return { status: "ok", latencyMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1_000_000) };
  } catch (error) {
    return {
      status: "error",
      latencyMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1_000_000),
      message: error instanceof Error ? error.message : String(error),
    };
  }
}
