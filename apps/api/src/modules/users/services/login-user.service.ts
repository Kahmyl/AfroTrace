import { Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthTokenService } from "../../auth/services/auth-token.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { LoginUserDto } from "../dto/login-user.dto";
import { UserStatus } from "../enums/user-status.enum";
import { UserRepository } from "../repositories/user.repository";
import { PasswordHasherService } from "../../../common/utils/password-hasher.service";

export type LoginUserResult = {
  accessToken: string;
  user: {
    id: string;
    email: string;
    role: string;
    status: string;
  };
};

@Injectable()
export class LoginUserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly passwordHasher: PasswordHasherService,
    private readonly authTokenService: AuthTokenService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async execute(dto: LoginUserDto): Promise<LoginUserResult> {
    const user = await this.userRepository.findByEmail(dto.email.toLowerCase());

    if (!user || !(await this.passwordHasher.verify(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password.");
    }

    if (user.status === UserStatus.Suspended || user.deletedAt) {
      throw new UnauthorizedException("User account is not allowed to sign in.");
    }

    await this.auditLogService.write({
      actorId: user.id,
      action: AuditAction.UserLoggedIn,
      entityType: "user",
      entityId: user.id,
    });

    return {
      accessToken: this.authTokenService.sign({ sub: user.id, role: user.role }),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    };
  }
}
