import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { OrderItem } from "../orders/entities/order-item.entity";
import { Order } from "../orders/entities/order.entity";
import { SaleListing } from "../orders/entities/sale-listing.entity";
import { RoyaltyEvent } from "../royalties/entities/royalty-event.entity";
import { LedgerEntry } from "./entities/ledger-entry.entity";
import { Payment } from "./entities/payment.entity";
import { PaymentAttempt } from "./entities/payment-attempt.entity";
import { StripeWebhookEvent } from "./entities/stripe-webhook-event.entity";
import { PaymentReconciliation } from "./entities/payment-reconciliation.entity";
import { Refund } from "./entities/refund.entity";
import { Dispute } from "./entities/dispute.entity";
import { Payout } from "./entities/payout.entity";
import { PayoutAccount } from "./entities/payout-account.entity";
import { PayoutTransfer } from "./entities/payout-transfer.entity";
import { AdminPaymentsController } from "./controllers/admin-payments.controller";
import { PaymentsController } from "./controllers/payments.controller";
import { StripeWebhookController } from "./controllers/stripe-webhook.controller";
import { ConnectAccountService } from "./services/connect-account.service";
import { InternalPaymentService } from "./services/internal-payment.service";
import { PaymentLedgerService } from "./services/payment-ledger.service";
import { PaymentReconciliationService } from "./services/payment-reconciliation.service";
import { RefundService } from "./services/refund.service";
import { StripeCheckoutService } from "./services/stripe-checkout.service";
import { StripeWebhookService } from "./services/stripe-webhook.service";
import { ConfigService } from "@nestjs/config";
import { PAYMENT_PROVIDER_CLIENT } from "./providers/payment-provider.client";
import { StripePaymentProviderClient } from "./providers/stripe-payment-provider.client";
import { InternalPaymentProviderClient } from "./providers/internal-payment-provider.client";

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, PaymentAttempt, StripeWebhookEvent, PaymentReconciliation, Refund, Dispute, LedgerEntry, Payout, PayoutAccount, PayoutTransfer, Order, OrderItem, SaleListing, RoyaltyEvent]),
    BullModule.registerQueue({ name: "payment" }),
    AuditModule,
  ],
  controllers: [PaymentsController, StripeWebhookController, AdminPaymentsController],
  providers: [
    InternalPaymentService,
    PaymentLedgerService,
    StripeCheckoutService,
    StripeWebhookService,
    ConnectAccountService,
    RefundService,
    PaymentReconciliationService,
    StripePaymentProviderClient,
    InternalPaymentProviderClient,
    {
      provide: PAYMENT_PROVIDER_CLIENT,
      inject: [ConfigService, StripePaymentProviderClient, InternalPaymentProviderClient],
      useFactory: (config: ConfigService, stripe: StripePaymentProviderClient, internal: InternalPaymentProviderClient) => (config.get<string>("payment.provider") === "stripe" ? stripe : internal),
    },
  ],
  exports: [TypeOrmModule, InternalPaymentService, PaymentLedgerService],
})
export class PaymentsModule {}
