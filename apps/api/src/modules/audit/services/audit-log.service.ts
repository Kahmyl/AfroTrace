import { Injectable } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { RequestContextService } from "../../../common/request-context/request-context.service";
import { AuditLog } from "../entities/audit-log.entity";
import { AuditAction } from "../enums/audit-action.enum";
import { AuditLogRepository } from "../repositories/audit-log.repository";

export type WriteAuditLogInput = {
  actorId?: string;
  action: AuditAction | string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  requestId?: string;
};

@Injectable()
export class AuditLogService {
  constructor(
    private readonly auditLogRepository: AuditLogRepository,
    private readonly requestContext: RequestContextService,
  ) {}

  async write(input: WriteAuditLogInput, manager?: EntityManager): Promise<AuditLog> {
    const context = this.requestContext.context;
    const auditLog = this.auditLogRepository.create({
      actorId: input.actorId ?? context?.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata ?? null,
      requestId: input.requestId ?? context?.requestId ?? null,
    });

    return this.auditLogRepository.save(auditLog, manager);
  }
}
