import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ArtworksModule } from "../artworks/artworks.module";
import { AuditModule } from "../audit/audit.module";
import { OrderItem } from "./entities/order-item.entity";
import { Order } from "./entities/order.entity";
import { OrderItemRepository } from "./repositories/order-item.repository";
import { OrderRepository } from "./repositories/order.repository";
import { CancelOrderService } from "./services/cancel-order.service";
import { CompleteOrderService } from "./services/complete-order.service";
import { ConfirmOrderPaymentService } from "./services/confirm-order-payment.service";
import { CreateOrderService } from "./services/create-order.service";
import { ReserveArtworkService } from "./services/reserve-artwork.service";
import { OrdersController } from "./controllers/orders.controller";

@Module({
  imports: [TypeOrmModule.forFeature([Order, OrderItem]), ArtworksModule, AuditModule],
  controllers: [OrdersController],
  providers: [OrderRepository, OrderItemRepository, CreateOrderService, ReserveArtworkService, ConfirmOrderPaymentService, CompleteOrderService, CancelOrderService],
  exports: [TypeOrmModule, OrderRepository, OrderItemRepository, CreateOrderService, ConfirmOrderPaymentService, CompleteOrderService, CancelOrderService],
})
export class OrdersModule {}
