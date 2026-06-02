import { Body, Controller, ForbiddenException, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { PaymentReconciliationService } from "../services/payment-reconciliation.service";
import { RefundService } from "../services/refund.service";

@Controller("admin/payments")
@UseGuards(AuthGuard)
export class AdminPaymentsController {
  constructor(
    private readonly refundService: RefundService,
    private readonly reconciliationService: PaymentReconciliationService,
  ) {}

  @Post(":paymentId/refunds")
  createRefund(@CurrentUser() actor: User, @Param("paymentId") paymentId: string, @Body() body: { amount?: number; reason?: string }) {
    return this.refundService.createRefund(actor, paymentId, body);
  }

  @Get("refunds")
  listRefunds(@CurrentUser() actor: User) {
    this.requireAdmin(actor);
    return this.refundService.listRefunds();
  }

  @Get("disputes")
  listDisputes(@CurrentUser() actor: User) {
    this.requireAdmin(actor);
    return this.reconciliationService.listDisputes();
  }

  @Get("reconciliations")
  listReconciliations(@CurrentUser() actor: User) {
    this.requireAdmin(actor);
    return this.reconciliationService.listReconciliations();
  }

  @Post("reconciliations/run")
  runReconciliation(@CurrentUser() actor: User) {
    return this.reconciliationService.run(actor);
  }

  private requireAdmin(actor: User) {
    if (actor.role !== UserRole.Admin) throw new ForbiddenException({ code: "ADMIN_REQUIRED", message: "Only admins can access payment operations." });
  }
}
