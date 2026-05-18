import { createHash } from "node:crypto";
import { ConflictException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { IdempotencyRecord, IdempotencyRecordStatus } from "./idempotency-record.entity";

export type IdempotencyInput = {
  scope: string;
  key: string;
  actorId?: string;
  payload: unknown;
};

@Injectable()
export class IdempotencyService {
  constructor(@InjectRepository(IdempotencyRecord) private readonly repository: Repository<IdempotencyRecord>) {}

  hashPayload(payload: unknown): string {
    return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  }

  async getCompleted<TResult>(input: IdempotencyInput, manager?: EntityManager): Promise<TResult | null> {
    const requestHash = this.hashPayload(input.payload);
    const record = await this.getRepository(manager).findOne({
      where: {
        scope: input.scope,
        key: input.key,
        actorId: input.actorId,
      },
    });

    if (!record) {
      return null;
    }

    if (record.requestHash !== requestHash) {
      throw new ConflictException({
        code: "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST",
        message: "Idempotency key was already used with a different request payload.",
      });
    }

    if (record.status === IdempotencyRecordStatus.Completed) {
      return record.responseBody as TResult;
    }

    throw new ConflictException({
      code: "IDEMPOTENCY_REQUEST_IN_PROGRESS",
      message: "An idempotent request with this key is already in progress.",
    });
  }

  async begin(input: IdempotencyInput, manager?: EntityManager): Promise<IdempotencyRecord> {
    const repository = this.getRepository(manager);
    const record = repository.create({
      scope: input.scope,
      key: input.key,
      actorId: input.actorId ?? null,
      requestHash: this.hashPayload(input.payload),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return repository.save(record);
  }

  async complete(record: IdempotencyRecord, responseBody: Record<string, unknown>, manager?: EntityManager): Promise<void> {
    await this.getRepository(manager).update(record.id, {
      status: IdempotencyRecordStatus.Completed,
      responseBody: responseBody as never,
    });
  }

  private getRepository(manager?: EntityManager): Repository<IdempotencyRecord> {
    return manager ? manager.getRepository(IdempotencyRecord) : this.repository;
  }
}
