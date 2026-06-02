import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";
import { HealthService } from "./health.service";

@Module({
  imports: [BullModule.registerQueue({ name: "blockchain" })],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
