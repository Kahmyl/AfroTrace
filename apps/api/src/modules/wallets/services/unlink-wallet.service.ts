import { BadRequestException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRepository } from "../../users/repositories/user.repository";
import { WalletEvents } from "../events/wallet.events";

export type UnlinkWalletResult = {
  userId: string;
  walletAddress: string;
  unlinked: true;
};

@Injectable()
export class UnlinkWalletService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User): Promise<UnlinkWalletResult> {
    if (!actor.walletAddress) {
      throw new BadRequestException({
        code: "WALLET_NOT_LINKED",
        message: "User does not have a linked wallet.",
      });
    }

    const walletAddress = actor.walletAddress;

    return this.transactionManager.runInTransaction(async (manager) => {
      actor.walletAddress = null;
      await this.userRepository.save(actor, manager);
      await this.auditLogService.write(
        {
          actorId: actor.id,
          action: AuditAction.WalletUnlinked,
          entityType: "user",
          entityId: actor.id,
          metadata: { walletAddress },
        },
        manager,
      );
      await this.eventDispatcher.queue(
        {
          name: WalletEvents.Unlinked,
          actorId: actor.id,
          payload: { userId: actor.id, walletAddress },
        },
        manager,
      );

      return { userId: actor.id, walletAddress, unlinked: true };
    });
  }
}
