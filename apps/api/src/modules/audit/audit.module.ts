import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditLog } from "./entities/audit-log.entity";
import { AuditLogRepository } from "./repositories/audit-log.repository";
import { AuditLogService } from "./services/audit-log.service";

@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  providers: [AuditLogRepository, AuditLogService],
  exports: [TypeOrmModule, AuditLogRepository, AuditLogService],
})
export class AuditModule {}
