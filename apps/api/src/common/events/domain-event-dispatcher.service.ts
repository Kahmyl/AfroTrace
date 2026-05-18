import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { RequestContextService } from "../request-context/request-context.service";
import { OutboxEvent } from "./outbox-event.entity";

export type QueueDomainEventInput = {
  name: string;
  payload: Record<string, unknown>;
  actorId?: string;
  requestId?: string;
  correlationId?: string;
};

@Injectable()
export class DomainEventDispatcherService {
  constructor(
    @InjectRepository(OutboxEvent) private readonly repository: Repository<OutboxEvent>,
    private readonly requestContext: RequestContextService,
  ) {}

  async queue(input: QueueDomainEventInput, manager?: EntityManager): Promise<OutboxEvent> {
    const context = this.requestContext.context;
    const repository = manager ? manager.getRepository(OutboxEvent) : this.repository;
    const event = repository.create({
      id: randomUUID(),
      name: input.name,
      payload: input.payload,
      actorId: input.actorId ?? context?.actorId ?? null,
      requestId: input.requestId ?? context?.requestId ?? null,
      correlationId: input.correlationId ?? context?.correlationId ?? null,
    });

    return repository.save(event);
  }
}
