import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, IsNull, Repository } from "typeorm";
import { WalletNonce } from "../entities/wallet-nonce.entity";

@Injectable()
export class WalletNonceRepository {
  constructor(@InjectRepository(WalletNonce) private readonly repository: Repository<WalletNonce>) {}

  create(data: Partial<WalletNonce>): WalletNonce {
    return this.repository.create(data);
  }

  save(walletNonce: WalletNonce, manager?: EntityManager): Promise<WalletNonce> {
    return this.getRepository(manager).save(walletNonce);
  }

  findUsableForUpdate(userId: string, walletAddress: string, nonce: string, manager: EntityManager): Promise<WalletNonce | null> {
    return manager.getRepository(WalletNonce).findOne({
      where: { userId, walletAddress, nonce, usedAt: IsNull() },
      lock: { mode: "pessimistic_write" },
    });
  }

  private getRepository(manager?: EntityManager): Repository<WalletNonce> {
    return manager ? manager.getRepository(WalletNonce) : this.repository;
  }
}
