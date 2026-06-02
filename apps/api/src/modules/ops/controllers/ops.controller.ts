import { Controller, ForbiddenException, Get, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { OpsMonitoringService } from "../services/ops-monitoring.service";

@Controller("admin/ops")
@UseGuards(AuthGuard)
export class OpsController {
  constructor(private readonly opsMonitoring: OpsMonitoringService) {}

  @Get("queues")
  queues(@CurrentUser() actor: User) {
    this.requireAdmin(actor);
    return this.opsMonitoring.getQueueSummaries();
  }

  @Get("outbox")
  outbox(@CurrentUser() actor: User) {
    this.requireAdmin(actor);
    return this.opsMonitoring.getOutboxSummary();
  }

  private requireAdmin(actor: User): void {
    if (actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only admins can access operational monitoring." });
    }
  }
}
