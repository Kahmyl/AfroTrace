import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { OrderItem } from "../entities/order-item.entity";

@Injectable()
export class OrderItemRepository {
  constructor(@InjectRepository(OrderItem) private readonly repository: Repository<OrderItem>) {}

  findByOrder(orderId: string, manager?: EntityManager): Promise<OrderItem[]> {
    return this.getRepository(manager).find({ where: { orderId } });
  }

  existsForArtwork(artworkId: string, manager?: EntityManager): Promise<boolean> {
    return this.getRepository(manager).exists({ where: { artworkId } });
  }

  findByArtwork(artworkId: string, manager?: EntityManager): Promise<OrderItem | null> {
    return this.getRepository(manager).findOne({ where: { artworkId } });
  }

  create(data: Partial<OrderItem>): OrderItem {
    return this.repository.create(data);
  }

  save(orderItem: OrderItem, manager?: EntityManager): Promise<OrderItem> {
    return this.getRepository(manager).save(orderItem);
  }

  private getRepository(manager?: EntityManager): Repository<OrderItem> {
    return manager ? manager.getRepository(OrderItem) : this.repository;
  }
}
