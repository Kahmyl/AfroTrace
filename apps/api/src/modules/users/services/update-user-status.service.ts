import { ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../entities/user.entity";
import { UserRole } from "../enums/user-role.enum";
import { UserStatus } from "../enums/user-status.enum";
import { UserRepository } from "../repositories/user.repository";
import { GetUserService } from "./get-user.service";

@Injectable()
export class UpdateUserStatusService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly getUserService: GetUserService,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, userId: string, status: UserStatus): Promise<User> {
    if (actor.role !== UserRole.Admin || actor.status === UserStatus.Suspended) {
      throw new ForbiddenException({
        code: "ADMIN_ROLE_REQUIRED",
        message: "Only active admins can update user status.",
      });
    }

    return this.transactionManager.runInTransaction(async (manager) => {
      const user = await this.getUserService.byId(userId);
      user.status = status;
      const savedUser = await this.userRepository.save(user, manager);

      await this.auditLogService.write(
        {
          actorId: actor.id,
          action: AuditAction.UserStatusUpdated,
          entityType: "user",
          entityId: user.id,
          metadata: { status },
        },
        manager,
      );
      await this.eventDispatcher.queue(
        {
          name: status === UserStatus.Suspended ? AuditAction.ArtistSuspended : AuditAction.UserStatusUpdated,
          actorId: actor.id,
          payload: { userId: user.id, status },
        },
        manager,
      );

      return savedUser;
    });
  }
}
