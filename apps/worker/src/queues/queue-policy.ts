import { deadLetterQueuePolicy } from "@afrotrace/shared-utils";

export const defaultJobOptions = {
  attempts: deadLetterQueuePolicy.attempts,
  backoff: {
    type: deadLetterQueuePolicy.backoff.type,
    delay: deadLetterQueuePolicy.backoff.delayMs,
  },
  removeOnComplete: 100,
  removeOnFail: false,
} as const;

export type CorrelatedJobData = {
  requestId?: string;
  correlationId: string;
};
