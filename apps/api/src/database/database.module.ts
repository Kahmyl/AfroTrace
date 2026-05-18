import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DomainEventDispatcherService } from "../common/events/domain-event-dispatcher.service";
import { OutboxEvent } from "../common/events/outbox-event.entity";
import { IdempotencyRecord } from "../common/idempotency/idempotency-record.entity";
import { IdempotencyService } from "../common/idempotency/idempotency.service";
import { RequestContextService } from "../common/request-context/request-context.service";
import { TransactionManagerService } from "../common/transactions/transaction-manager.service";
import { PasswordHasherService } from "../common/utils/password-hasher.service";

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([OutboxEvent, IdempotencyRecord])],
  providers: [RequestContextService, TransactionManagerService, DomainEventDispatcherService, IdempotencyService, PasswordHasherService],
  exports: [RequestContextService, TransactionManagerService, DomainEventDispatcherService, IdempotencyService, PasswordHasherService],
})
export class DatabaseModule {}
