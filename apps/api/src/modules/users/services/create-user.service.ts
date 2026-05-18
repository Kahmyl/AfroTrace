import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { PasswordHasherService } from "../../../common/utils/password-hasher.service";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { CreateUserDto } from "../dto/create-user.dto";
import { User } from "../entities/user.entity";
import { UserRole } from "../enums/user-role.enum";
import { UserStatus } from "../enums/user-status.enum";
import { UserRepository } from "../repositories/user.repository";

@Injectable()
export class CreateUserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasherService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(dto: CreateUserDto): Promise<User> {
    if (dto.role === UserRole.Admin) {
      throw new ForbiddenException({
        code: "ADMIN_REGISTRATION_DISABLED",
        message: "Admin accounts must be provisioned by an existing administrator.",
      });
    }

    const existingUser = await this.userRepository.findByEmail(dto.email.toLowerCase());

    if (existingUser) {
      throw new ConflictException({
        code: "USER_EMAIL_ALREADY_EXISTS",
        message: "A user with this email already exists.",
      });
    }

    const user = this.userRepository.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email.toLowerCase(),
      passwordHash: await this.passwordHasher.hash(dto.password),
      role: dto.role,
      walletAddress: dto.walletAddress ?? null,
      status: UserStatus.Active,
    });
    const savedUser = await this.userRepository.save(user);

    await this.auditLogService.write({
      actorId: savedUser.id,
      action: AuditAction.UserRegistered,
      entityType: "user",
      entityId: savedUser.id,
      metadata: { role: savedUser.role },
    });
    await this.eventDispatcher.queue({
      name: AuditAction.UserRegistered,
      actorId: savedUser.id,
      payload: { userId: savedUser.id, role: savedUser.role },
    });

    return savedUser;
  }
}
