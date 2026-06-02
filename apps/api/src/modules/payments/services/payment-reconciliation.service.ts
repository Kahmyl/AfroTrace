import { ForbiddenException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { Dispute } from "../entities/dispute.entity";
import { PaymentReconciliation } from "../entities/payment-reconciliation.entity";
import { Payment } from "../entities/payment.entity";
import { PaymentRecordStatus, PaymentReconciliationStatus } from "../enums/payment.enum";

@Injectable()
export class PaymentReconciliationService {
  constructor(
    @InjectRepository(Payment) private readonly paymentRepository: Repository<Payment>,
    @InjectRepository(PaymentReconciliation) private readonly reconciliationRepository: Repository<PaymentReconciliation>,
    @InjectRepository(Dispute) private readonly disputeRepository: Repository<Dispute>,
  ) {}

  listReconciliations() {
    return this.reconciliationRepository.find({ order: { createdAt: "DESC" } });
  }

  listDisputes() {
    return this.disputeRepository.find({ order: { createdAt: "DESC" } });
  }

  async run(actor: User) {
    if (actor.role !== UserRole.Admin) throw new ForbiddenException({ code: "ADMIN_REQUIRED", message: "Only admins can run reconciliation." });
    const stalePending = await this.paymentRepository.find({
      where: { status: PaymentRecordStatus.Created },
      take: 100,
      order: { createdAt: "ASC" },
    });
    const rows: PaymentReconciliation[] = [];
    for (const payment of stalePending) {
      rows.push(
        await this.reconciliationRepository.save(
          this.reconciliationRepository.create({
            paymentId: payment.id,
            providerReference: payment.providerPaymentIntentId ?? payment.providerReference,
            mismatchType: "pending_payment_requires_provider_check",
            status: PaymentReconciliationStatus.NeedsReview,
            details: { providerStatus: payment.providerStatus, orderId: payment.orderId },
          }),
        ),
      );
    }
    return { scanned: stalePending.length, created: rows.length, rows };
  }
}
