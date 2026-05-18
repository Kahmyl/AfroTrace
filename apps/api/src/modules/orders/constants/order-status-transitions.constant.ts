import { OrderStatus } from "../enums/order-status.enum";

export const ORDER_STATUS_TRANSITIONS = {
  [OrderStatus.Pending]: [OrderStatus.Confirmed, OrderStatus.Cancelled, OrderStatus.Failed],
  [OrderStatus.Confirmed]: [OrderStatus.Completed, OrderStatus.Cancelled, OrderStatus.Failed],
  [OrderStatus.Completed]: [OrderStatus.Refunded],
  [OrderStatus.Cancelled]: [],
  [OrderStatus.Failed]: [],
  [OrderStatus.Refunded]: [],
} as const satisfies Record<OrderStatus, readonly OrderStatus[]>;

export function isAllowedOrderStatusTransition(from: OrderStatus, to: OrderStatus): boolean {
  return (ORDER_STATUS_TRANSITIONS[from] as readonly OrderStatus[]).includes(to);
}
