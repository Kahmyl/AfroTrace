export type OutboxEventStatus = "pending" | "processing" | "published" | "failed";

export type OutboxEventRecord = {
  id: string;
  name: string;
  payload: Record<string, unknown>;
  actor_id: string | null;
  request_id: string | null;
  correlation_id: string | null;
  status: OutboxEventStatus;
  attempts: number;
};
