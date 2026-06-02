import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { OpsController } from "./controllers/ops.controller";
import { MetricsController } from "./controllers/metrics.controller";
import { OpsMonitoringService, opsQueueRegistrations } from "./services/ops-monitoring.service";

@Module({
  imports: [BullModule.registerQueue(...opsQueueRegistrations)],
  controllers: [OpsController, MetricsController],
  providers: [OpsMonitoringService],
  exports: [OpsMonitoringService],
})
export class OpsModule {}
