import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Order } from "../orders/entities/order.entity";
import { RoyaltyEvent } from "./entities/royalty-event.entity";
import { RoyaltiesController } from "./controllers/royalties.controller";

@Module({
  imports: [TypeOrmModule.forFeature([RoyaltyEvent, Order])],
  controllers: [RoyaltiesController],
  exports: [TypeOrmModule],
})
export class RoyaltiesModule {}
