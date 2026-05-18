import { Body, Controller, ForbiddenException, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../entities/user.entity";
import { UserRole } from "../enums/user-role.enum";
import { UpdateUserStatusDto } from "../dto/update-user-status.dto";
import { UserRepository } from "../repositories/user.repository";
import { UpdateUserStatusService } from "../services/update-user-status.service";

@Controller("users")
@UseGuards(AuthGuard)
export class UsersController {
  constructor(
    private readonly updateUserStatusService: UpdateUserStatusService,
    private readonly userRepository: UserRepository,
  ) {}

  @Get()
  list(@CurrentUser() actor: User) {
    if (actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only admins can list users." });
    }

    return this.userRepository.findAll();
  }

  @Patch(":id/status")
  updateStatus(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: UpdateUserStatusDto) {
    return this.updateUserStatusService.execute(actor, id, dto.status);
  }
}
