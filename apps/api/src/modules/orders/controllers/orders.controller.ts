import { Body, Controller, ForbiddenException, Get, Param, Post, UseGuards } from "@nestjs/common";
import { IdempotencyKey } from "../../../common/decorators/idempotency-key.decorator";
import { requireIdempotencyKey } from "../../../common/idempotency/require-idempotency-key";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { CreateOrderDto } from "../dto/create-order.dto";
import { CancelOrderService } from "../services/cancel-order.service";
import { CompleteOrderService } from "../services/complete-order.service";
import { ConfirmOrderPaymentService } from "../services/confirm-order-payment.service";
import { CreateOrderService } from "../services/create-order.service";
import { OrderRepository } from "../repositories/order.repository";

@Controller("orders")
@UseGuards(AuthGuard)
export class OrdersController {
  constructor(
    private readonly createOrderService: CreateOrderService,
    private readonly confirmOrderPaymentService: ConfirmOrderPaymentService,
    private readonly completeOrderService: CompleteOrderService,
    private readonly cancelOrderService: CancelOrderService,
    private readonly orderRepository: OrderRepository,
  ) {}

  @Get("me")
  listMine(@CurrentUser() actor: User) {
    if (actor.role !== UserRole.Buyer) {
      throw new ForbiddenException({ code: "BUYER_ROLE_REQUIRED", message: "Only buyers can view buyer orders." });
    }
    return this.orderRepository.findByBuyer(actor.id);
  }

  @Get("admin")
  listAdmin(@CurrentUser() actor: User) {
    if (actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "ADMIN_ROLE_REQUIRED", message: "Only admins can view all orders." });
    }
    return this.orderRepository.findAll();
  }

  @Post()
  create(@CurrentUser() actor: User, @Body() dto: CreateOrderDto, @IdempotencyKey() idempotencyKey?: string) {
    return this.createOrderService.execute(actor, dto, requireIdempotencyKey(idempotencyKey));
  }

  @Post(":id/confirm-payment")
  confirmPayment(@CurrentUser() actor: User, @Param("id") id: string, @IdempotencyKey() idempotencyKey?: string) {
    return this.confirmOrderPaymentService.execute(actor, id, requireIdempotencyKey(idempotencyKey));
  }

  @Post(":id/complete")
  complete(@CurrentUser() actor: User, @Param("id") id: string, @IdempotencyKey() idempotencyKey?: string) {
    return this.completeOrderService.execute(actor, id, requireIdempotencyKey(idempotencyKey));
  }

  @Post(":id/cancel")
  cancel(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.cancelOrderService.execute(actor, id);
  }
}
