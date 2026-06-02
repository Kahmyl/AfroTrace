import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { validateWorkerEnvironment } from "./config/environment";
import { AiServiceClient } from "./clients/ai-service.client";
import { ArtworkAiProcessor } from "./processors/artwork-ai.processor";
import { BlockchainProcessor } from "./processors/blockchain.processor";
import { NotificationProcessor } from "./processors/notification.processor";
import { PaymentProcessor } from "./processors/payment.processor";
import { IntelligenceProcessor } from "./processors/intelligence.processor";
import { SearchIndexProcessor } from "./processors/search-index.processor";
import { VerificationProcessor } from "./processors/verification.processor";
import { OutboxConsumerService } from "./outbox/outbox-consumer.service";
import { OutboxHandlers } from "./outbox/outbox-handlers";
import { deadLetterQueueNames, queueNames } from "./queues/queue-names";
import { defaultJobOptions } from "./queues/queue-policy";
import { ArtworkAiService } from "./services/artwork-ai.service";
import { BlockchainWorkerService } from "./services/blockchain.service";
import { VerificationWorkerService } from "./services/verification.service";
import { IntelligenceWorkerService } from "./services/intelligence.service";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateWorkerEnvironment }),
    LoggerModule.forRoot(),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: { url: config.get<string>("REDIS_URL", "redis://localhost:6379") },
      }),
    }),
    BullModule.registerQueue(
      ...[...queueNames, ...deadLetterQueueNames].map((name) => ({
        name,
        defaultJobOptions,
      })),
    ),
  ],
  providers: [
    ArtworkAiProcessor,
    SearchIndexProcessor,
    BlockchainProcessor,
    PaymentProcessor,
    IntelligenceProcessor,
    NotificationProcessor,
    VerificationProcessor,
    OutboxHandlers,
    OutboxConsumerService,
    AiServiceClient,
    ArtworkAiService,
    BlockchainWorkerService,
    VerificationWorkerService,
    IntelligenceWorkerService,
  ],
})
export class WorkerModule {}
