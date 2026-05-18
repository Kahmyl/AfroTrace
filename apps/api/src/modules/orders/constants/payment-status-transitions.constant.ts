import { PaymentStatus } from "../enums/payment-status.enum";

export const PAYMENT_STATUS_TRANSITIONS = {
  [PaymentStatus.Unpaid]: [PaymentStatus.PaymentPending, PaymentStatus.Paid, PaymentStatus.Failed],
  [PaymentStatus.PaymentPending]: [PaymentStatus.Paid, PaymentStatus.Failed],
  [PaymentStatus.Paid]: [PaymentStatus.Refunded],
  [PaymentStatus.Failed]: [PaymentStatus.PaymentPending],
  [PaymentStatus.Refunded]: [],
} as const satisfies Record<PaymentStatus, readonly PaymentStatus[]>;

export function isAllowedPaymentStatusTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return (PAYMENT_STATUS_TRANSITIONS[from] as readonly PaymentStatus[]).includes(to);
}
