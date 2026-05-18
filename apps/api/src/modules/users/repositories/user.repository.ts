import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { User } from "../entities/user.entity";

@Injectable()
export class UserRepository {
  constructor(@InjectRepository(User) private readonly repository: Repository<User>) {}

  findById(id: string, manager?: EntityManager): Promise<User | null> {
    return this.getRepository(manager).findOne({ where: { id } });
  }

  findByEmail(email: string, manager?: EntityManager): Promise<User | null> {
    return this.getRepository(manager).findOne({ where: { email } });
  }

  findByWalletAddress(walletAddress: string, manager?: EntityManager): Promise<User | null> {
    return this.getRepository(manager).findOne({ where: { walletAddress } });
  }

  exists(id: string, manager?: EntityManager): Promise<boolean> {
    return this.getRepository(manager).exists({ where: { id } });
  }

  findAll(manager?: EntityManager): Promise<User[]> {
    return this.getRepository(manager).find({ order: { createdAt: "DESC" }, take: 100 });
  }

  create(data: Partial<User>): User {
    return this.repository.create(data);
  }

  save(user: User, manager?: EntityManager): Promise<User> {
    return this.getRepository(manager).save(user);
  }

  private getRepository(manager?: EntityManager): Repository<User> {
    return manager ? manager.getRepository(User) : this.repository;
  }
}
