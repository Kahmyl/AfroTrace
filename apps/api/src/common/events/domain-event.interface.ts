export interface DomainEventEnvelope<TName extends string, TPayload extends Record<string, unknown>> {
  id: string;
  name: TName;
  occurredAt: Date;
  payload: TPayload;
  actorId?: string;
  requestId?: string;
  correlationId?: string;
}
