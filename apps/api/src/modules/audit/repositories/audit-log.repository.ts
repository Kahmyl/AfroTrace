import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { AuditLog } from "../entities/audit-log.entity";

@Injectable()
export class AuditLogRepository {
  constructor(@InjectRepository(AuditLog) private readonly repository: Repository<AuditLog>) {}

  create(data: Partial<AuditLog>): AuditLog {
    return this.repository.create(data);
  }

  save(auditLog: AuditLog, manager?: EntityManager): Promise<AuditLog> {
    return this.getRepository(manager).save(auditLog);
  }

  private getRepository(manager?: EntityManager): Repository<AuditLog> {
    return manager ? manager.getRepository(AuditLog) : this.repository;
  }
}
