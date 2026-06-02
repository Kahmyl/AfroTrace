import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { requireIdempotencyKey } from "../../../common/idempotency/require-idempotency-key";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { Order } from "../../orders/entities/order.entity";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { LedgerEntry } from "../entities/ledger-entry.entity";
import { Payout } from "../entities/payout.entity";
import { InternalPaymentService } from "../services/internal-payment.service";
import { ForbiddenException } from "@nestjs/common";
import { StripeCheckoutService } from "../services/stripe-checkout.service";
import { ConnectAccountService } from "../services/connect-account.service";

@Controller("payments")
@UseGuards(AuthGuard)
export class PaymentsController {
  constructor(
    private readonly internalPaymentService: InternalPaymentService,
    private readonly stripeCheckoutService: StripeCheckoutService,
    private readonly connectAccountService: ConnectAccountService,
    @InjectRepository(Order) private readonly orderRepository: Repository<Order>,
    @InjectRepository(LedgerEntry) private readonly ledgerRepository: Repository<LedgerEntry>,
    @InjectRepository(Payout) private readonly payoutRepository: Repository<Payout>,
  ) {}

  @Post("orders/:orderId/pay")
  payOrder(@CurrentUser() actor: User, @Param("orderId") orderId: string, @IdempotencyKey() idempotencyKey?: string) {
    return this.internalPaymentService.payOrder(actor, orderId, requireIdempotencyKey(idempotencyKey));
  }

  @Post("orders/:orderId/intent")
  createPaymentIntent(@CurrentUser() actor: User, @Param("orderId") orderId: string, @IdempotencyKey() idempotencyKey?: string) {
    return this.stripeCheckoutService.createPaymentIntent(actor, orderId, requireIdempotencyKey(idempotencyKey));
  }

  @Get("orders/:orderId")
  async listOrderPayments(@CurrentUser() actor: User, @Param("orderId") orderId: string) {
    await this.requireOrderAccess(actor, orderId);
    return this.internalPaymentService.listOrderPayments(orderId);
  }

  @Get("ledger/orders/:orderId")
  async listOrderLedger(@CurrentUser() actor: User, @Param("orderId") orderId: string) {
    await this.requireOrderAccess(actor, orderId);
    return this.ledgerRepository.find({ where: { orderId }, order: { createdAt: "ASC" } });
  }

  @Get("payouts/orders/:orderId")
  async listOrderPayouts(@CurrentUser() actor: User, @Param("orderId") orderId: string) {
    await this.requireOrderAccess(actor, orderId);
    return this.payoutRepository.find({ where: { orderId }, order: { createdAt: "ASC" } });
  }

  @Post("connect/accounts")
  createConnectAccount(@CurrentUser() actor: User) {
    return this.connectAccountService.createOrGetAccount(actor);
  }

  @Get("connect/accounts/me")
  getMyConnectAccount(@CurrentUser() actor: User) {
    return this.connectAccountService.getMyAccount(actor);
  }

  @Post("connect/accounts/:id/onboarding-link")
  createConnectOnboardingLink(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.connectAccountService.createOnboardingLink(actor, id);
  }

  private async requireOrderAccess(actor: User, orderId: string) {
    const order = await this.orderRepository.findOne({ where: { id: orderId } });
    if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });
    if (actor.role !== UserRole.Admin && order.buyerId !== actor.id) {
      throw new ForbiddenException({ code: "ORDER_FINANCIAL_RECORD_FORBIDDEN", message: "You cannot view financial records for this order." });
    }
  }
}
