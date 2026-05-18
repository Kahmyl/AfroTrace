export const queueNames = [
  "artwork-ai",
  "search-index",
  "blockchain",
  "payment",
  "notification",
  "verification",
] as const;

export const deadLetterQueueNames = queueNames.map((name) => `${name}-dead-letter` as const);

export type QueueName = (typeof queueNames)[number];
