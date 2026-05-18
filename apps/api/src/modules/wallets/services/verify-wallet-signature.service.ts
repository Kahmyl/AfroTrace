import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import { verifyMessage } from "viem";
import { DomainEventDispatcherService } from "../../../common/events/domain-event-dispatcher.service";
import { TransactionManagerService } from "../../../common/transactions/transaction-manager.service";
import { AuditAction } from "../../audit/enums/audit-action.enum";
import { AuditLogService } from "../../audit/services/audit-log.service";
import { User } from "../../users/entities/user.entity";
import { UserRepository } from "../../users/repositories/user.repository";
import { VerifyWalletSignatureDto } from "../dto/verify-wallet-signature.dto";
import { WalletEvents } from "../events/wallet.events";
import { WalletNonceRepository } from "../repositories/wallet-nonce.repository";
import { WalletAddressService } from "./wallet-address.service";

export type VerifyWalletSignatureResult = {
  userId: string;
  walletAddress: string;
  linked: true;
};

@Injectable()
export class VerifyWalletSignatureService {
  constructor(
    private readonly walletNonceRepository: WalletNonceRepository,
    private readonly walletAddressService: WalletAddressService,
    private readonly userRepository: UserRepository,
    private readonly transactionManager: TransactionManagerService,
    private readonly auditLogService: AuditLogService,
    private readonly eventDispatcher: DomainEventDispatcherService,
  ) {}

  async execute(actor: User, dto: VerifyWalletSignatureDto): Promise<VerifyWalletSignatureResult> {
    const walletAddress = this.walletAddressService.normalize(dto.walletAddress);

    return this.transactionManager.runInTransaction(async (manager) => {
      const walletNonce = await this.walletNonceRepository.findUsableForUpdate(actor.id, walletAddress, dto.nonce, manager);

      if (!walletNonce) {
        throw new BadRequestException({
          code: "WALLET_NONCE_INVALID",
          message: "Wallet nonce is invalid or already used.",
        });
      }

      if (walletNonce.expiresAt.getTime() <= Date.now()) {
        throw new BadRequestException({
          code: "WALLET_NONCE_EXPIRED",
          message: "Wallet nonce has expired.",
        });
      }

      if (walletNonce.message !== dto.message) {
        throw new BadRequestException({
          code: "WALLET_MESSAGE_MISMATCH",
          message: "Wallet verification message does not match the issued nonce.",
        });
      }

      const signatureValid = await verifyMessage({
        address: walletAddress as `0x${string}`,
        message: dto.message,
        signature: dto.signature as `0x${string}`,
      });

      if (!signatureValid) {
        throw new BadRequestException({
          code: "WALLET_SIGNATURE_INVALID",
          message: "Wallet signature could not be verified.",
        });
      }

      const existingWalletOwner = await this.userRepository.findByWalletAddress(walletAddress, manager);

      if (existingWalletOwner && existingWalletOwner.id !== actor.id) {
        throw new ConflictException({
          code: "WALLET_ADDRESS_ALREADY_LINKED",
          message: "Wallet address is already linked to another user.",
        });
      }

      actor.walletAddress = walletAddress;
      walletNonce.usedAt = new Date();
      await this.userRepository.save(actor, manager);
      await this.walletNonceRepository.save(walletNonce, manager);
      await this.auditLogService.write(
        {
          actorId: actor.id,
          action: AuditAction.WalletLinked,
          entityType: "user",
          entityId: actor.id,
          metadata: { walletAddress },
        },
        manager,
      );
      await this.eventDispatcher.queue(
        {
          name: WalletEvents.Linked,
          actorId: actor.id,
          payload: { userId: actor.id, walletAddress },
        },
        manager,
      );

      return { userId: actor.id, walletAddress, linked: true };
    });
  }
}
