import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource, EntityManager } from "typeorm";

export type TransactionIsolationLevel =
  | "READ UNCOMMITTED"
  | "READ COMMITTED"
  | "REPEATABLE READ"
  | "SERIALIZABLE";

export type TransactionOptions = {
  isolation?: TransactionIsolationLevel;
};

@Injectable()
export class TransactionManagerService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async runInTransaction<TResult>(
    work: (manager: EntityManager) => Promise<TResult>,
    options: TransactionOptions = {},
  ): Promise<TResult> {
    if (options.isolation) {
      return this.dataSource.transaction(options.isolation, work);
    }

    return this.dataSource.transaction(work);
  }
}
