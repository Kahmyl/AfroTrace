import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { Order } from "../entities/order.entity";

@Injectable()
export class OrderRepository {
  constructor(@InjectRepository(Order) private readonly repository: Repository<Order>) {}

  findById(id: string, manager?: EntityManager): Promise<Order | null> {
    return this.getRepository(manager).findOne({ where: { id } });
  }

  findByBuyer(buyerId: string, manager?: EntityManager): Promise<Order[]> {
    return this.getRepository(manager).find({ where: { buyerId }, relations: { items: { artwork: true, listing: true, seller: true } }, order: { createdAt: "DESC" } });
  }

  findAll(manager?: EntityManager): Promise<Order[]> {
    return this.getRepository(manager).find({ relations: { buyer: true, items: { artwork: true, listing: true, seller: true } }, order: { createdAt: "DESC" }, take: 100 });
  }

  findByIdWithItems(id: string, manager?: EntityManager): Promise<Order | null> {
    return this.getRepository(manager).findOne({ where: { id }, relations: { items: true } });
  }

  findForUpdate(id: string, manager: EntityManager): Promise<Order | null> {
    return manager.getRepository(Order).findOne({
      where: { id },
      lock: { mode: "pessimistic_write" },
    });
  }

  create(data: Partial<Order>): Order {
    return this.repository.create(data);
  }

  save(order: Order, manager?: EntityManager): Promise<Order> {
    return this.getRepository(manager).save(order);
  }

  private getRepository(manager?: EntityManager): Repository<Order> {
    return manager ? manager.getRepository(Order) : this.repository;
  }
}
