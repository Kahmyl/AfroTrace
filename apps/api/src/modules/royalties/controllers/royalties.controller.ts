import { Controller, ForbiddenException, Get, Param, UseGuards } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { Order } from "../../orders/entities/order.entity";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { RoyaltyEvent } from "../entities/royalty-event.entity";

@Controller("royalties")
@UseGuards(AuthGuard)
export class RoyaltiesController {
  constructor(
    @InjectRepository(RoyaltyEvent) private readonly royaltyEventRepository: Repository<RoyaltyEvent>,
    @InjectRepository(Order) private readonly orderRepository: Repository<Order>,
  ) {}

  @Get("orders/:orderId")
  async listOrderRoyalties(@CurrentUser() actor: User, @Param("orderId") orderId: string) {
    const order = await this.orderRepository.findOne({ where: { id: orderId } });
    if (!order) throw new ForbiddenException({ code: "ORDER_NOT_FOUND", message: "Order was not found." });
    if (actor.role !== UserRole.Admin && order.buyerId !== actor.id) {
      throw new ForbiddenException({ code: "ORDER_ROYALTY_RECORD_FORBIDDEN", message: "You cannot view royalty records for this order." });
    }
    return this.royaltyEventRepository.find({ where: { orderId }, order: { createdAt: "ASC" } });
  }
}
