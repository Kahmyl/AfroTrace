import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LoggerModule } from "nestjs-pino";
import { RateLimitGuard } from "./common/guards/rate-limit.guard";
import { MetricsModule } from "./common/metrics/metrics.module";
import { configuration, validateEnvironment } from "./config/configuration";
import { DatabaseModule } from "./database/database.module";
import { typeOrmConfig } from "./database/typeorm.config";
import { AdminModule } from "./modules/admin/admin.module";
import { AiModule } from "./modules/ai/ai.module";
import { AuditModule } from "./modules/audit/audit.module";
import { ArtistsModule } from "./modules/artists/artists.module";
import { ArtworksModule } from "./modules/artworks/artworks.module";
import { AuthModule } from "./modules/auth/auth.module";
import { BlockchainModule } from "./modules/blockchain/blockchain.module";
import { HealthModule } from "./modules/health/health.module";
import { IntelligenceModule } from "./modules/intelligence/intelligence.module";
import { OpsModule } from "./modules/ops/ops.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { ProvenanceModule } from "./modules/provenance/provenance.module";
import { RoyaltiesModule } from "./modules/royalties/royalties.module";
import { StorageModule } from "./modules/storage/storage.module";
import { UsersModule } from "./modules/users/users.module";
import { VerificationModule } from "./modules/verification/verification.module";
import { WalletsModule } from "./modules/wallets/wallets.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration], validate: validateEnvironment }),
    MetricsModule,
    LoggerModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: typeOrmConfig,
    }),
    DatabaseModule,
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: { url: config.getOrThrow<string>("redisUrl") },
      }),
    }),
    AuthModule,
    UsersModule,
    WalletsModule,
    ArtistsModule,
    ArtworksModule,
    OrdersModule,
    PaymentsModule,
    ProvenanceModule,
    VerificationModule,
    RoyaltiesModule,
    BlockchainModule,
    IntelligenceModule,
    AdminModule,
    AiModule,
    AuditModule,
    StorageModule,
    HealthModule,
    OpsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule {}
