import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";

export async function instrumentJob<T>(logger: Logger, job: Job, handler: () => Promise<T>): Promise<T> {
  const startedAt = process.hrtime.bigint();
  logger.log({
    message: "worker job started",
    queueName: job.queueName,
    jobId: job.id,
    jobName: job.name,
    attemptsMade: job.attemptsMade,
    requestId: readJobField(job, "requestId"),
    correlationId: readJobField(job, "correlationId"),
  });

  try {
    const result = await handler();
    logger.log({
      message: "worker job completed",
      queueName: job.queueName,
      jobId: job.id,
      jobName: job.name,
      durationMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1_000_000),
      requestId: readJobField(job, "requestId"),
      correlationId: readJobField(job, "correlationId"),
    });
    return result;
  } catch (error) {
    logger.error({
      message: "worker job failed",
      queueName: job.queueName,
      jobId: job.id,
      jobName: job.name,
      attemptsMade: job.attemptsMade,
      durationMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1_000_000),
      requestId: readJobField(job, "requestId"),
      correlationId: readJobField(job, "correlationId"),
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

function readJobField(job: Job, field: string): unknown {
  return typeof job.data === "object" && job.data !== null ? (job.data as Record<string, unknown>)[field] : undefined;
}
