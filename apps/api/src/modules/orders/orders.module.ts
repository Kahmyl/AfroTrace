import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ArtworksModule } from "../artworks/artworks.module";
import { AuditModule } from "../audit/audit.module";
import { Artwork } from "../artworks/entities/artwork.entity";
import { ArtworkNft } from "../blockchain/entities/artwork-nft.entity";
import { User } from "../users/entities/user.entity";
import { OrderItem } from "./entities/order-item.entity";
import { Order } from "./entities/order.entity";
import { SaleListing } from "./entities/sale-listing.entity";
import { OrderItemRepository } from "./repositories/order-item.repository";
import { OrderRepository } from "./repositories/order.repository";
import { CancelOrderService } from "./services/cancel-order.service";
import { CompleteOrderService } from "./services/complete-order.service";
import { ConfirmOrderPaymentService } from "./services/confirm-order-payment.service";
import { CreateOrderService } from "./services/create-order.service";
import { ReserveArtworkService } from "./services/reserve-artwork.service";
import { OrdersController } from "./controllers/orders.controller";
import { CreateResaleListingService } from "./services/create-resale-listing.service";
import { ListingsController } from "./controllers/listings.controller";
import { ResalesController } from "./controllers/resales.controller";

@Module({
  imports: [TypeOrmModule.forFeature([Order, OrderItem, SaleListing, Artwork, ArtworkNft, User]), ArtworksModule, AuditModule],
  controllers: [OrdersController, ListingsController, ResalesController],
  providers: [OrderRepository, OrderItemRepository, CreateOrderService, ReserveArtworkService, ConfirmOrderPaymentService, CompleteOrderService, CancelOrderService, CreateResaleListingService],
  exports: [TypeOrmModule, OrderRepository, OrderItemRepository, CreateOrderService, ConfirmOrderPaymentService, CompleteOrderService, CancelOrderService],
})
export class OrdersModule {}
