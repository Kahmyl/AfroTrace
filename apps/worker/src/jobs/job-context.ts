import type { Job } from "bullmq";

export function getJobCorrelationId(job: Job) {
  const data = job.data as { correlationId?: string };
  return data.correlationId ?? `job_${job.id}`;
}
