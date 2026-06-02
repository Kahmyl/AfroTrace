import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../../users/entities/user.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { PayoutAccount } from "../entities/payout-account.entity";
import { PaymentProvider, PayoutAccountStatus } from "../enums/payment.enum";
import { PAYMENT_PROVIDER_CLIENT, PaymentProviderClient } from "../providers/payment-provider.client";

@Injectable()
export class ConnectAccountService {
  constructor(
    @Inject(PAYMENT_PROVIDER_CLIENT) private readonly providerClient: PaymentProviderClient,
    @InjectRepository(PayoutAccount) private readonly payoutAccountRepository: Repository<PayoutAccount>,
    private readonly config: ConfigService,
  ) {}

  async createOrGetAccount(actor: User) {
    if (actor.role !== UserRole.Artist && actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "PAYOUT_ACCOUNT_ROLE_REQUIRED", message: "Only artists can create payout accounts." });
    }
    const existing = await this.payoutAccountRepository.findOne({ where: { userId: actor.id, provider: PaymentProvider.Stripe } });
    if (existing) return this.refreshAccount(existing);
    const account = await this.providerClient.createConnectAccount({
      email: actor.email,
      metadata: { userId: actor.id, platform: "afrotrace" },
      idempotencyKey: `connect-account:${actor.id}`,
    });
    return this.payoutAccountRepository.save(
      this.payoutAccountRepository.create({
        userId: actor.id,
        provider: PaymentProvider.Stripe,
        providerAccountId: account.id,
        status: this.statusFor(account.payoutsEnabled, account.detailsSubmitted),
        chargesEnabled: account.chargesEnabled,
        payoutsEnabled: account.payoutsEnabled,
        detailsSubmitted: account.detailsSubmitted,
        requirementsDue: account.requirementsDue,
      }),
    );
  }

  async getMyAccount(actor: User) {
    const account = await this.payoutAccountRepository.findOne({ where: { userId: actor.id, provider: PaymentProvider.Stripe } });
    return account ? this.refreshAccount(account) : null;
  }

  async createOnboardingLink(actor: User, payoutAccountId: string) {
    const account = await this.payoutAccountRepository.findOne({ where: { id: payoutAccountId, userId: actor.id } });
    if (!account && actor.role !== UserRole.Admin) {
      throw new ForbiddenException({ code: "PAYOUT_ACCOUNT_NOT_FOUND", message: "Payout account was not found." });
    }
    const ownedAccount = account ?? (await this.payoutAccountRepository.findOne({ where: { id: payoutAccountId } }));
    if (!ownedAccount) throw new ForbiddenException({ code: "PAYOUT_ACCOUNT_NOT_FOUND", message: "Payout account was not found." });
    return this.providerClient.createOnboardingLink({
      accountId: ownedAccount.providerAccountId,
      refreshUrl: this.config.get<string>("payment.stripePaymentCancelUrl") ?? "http://localhost:5173/dashboard",
      returnUrl: this.config.get<string>("payment.stripePaymentSuccessUrl") ?? "http://localhost:5173/dashboard",
    });
  }

  private async refreshAccount(account: PayoutAccount) {
    const remote = await this.providerClient.retrieveConnectAccount(account.providerAccountId);
    account.chargesEnabled = remote.chargesEnabled;
    account.payoutsEnabled = remote.payoutsEnabled;
    account.detailsSubmitted = remote.detailsSubmitted;
    account.requirementsDue = remote.requirementsDue;
    account.status = this.statusFor(remote.payoutsEnabled, remote.detailsSubmitted);
    return this.payoutAccountRepository.save(account);
  }

  private statusFor(payoutsEnabled: boolean, detailsSubmitted: boolean) {
    if (payoutsEnabled) return PayoutAccountStatus.Enabled;
    return detailsSubmitted ? PayoutAccountStatus.Pending : PayoutAccountStatus.OnboardingRequired;
  }
}
