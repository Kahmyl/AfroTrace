import { BadRequestException, ConflictException } from "@nestjs/common";
import { privateKeyToAccount } from "viem/accounts";
import { VerifyWalletSignatureService } from "../src/modules/wallets/services/verify-wallet-signature.service";
import { WalletAddressService } from "../src/modules/wallets/services/wallet-address.service";

describe("wallet flows", () => {
  it("normalizes valid wallet addresses and rejects invalid ones", () => {
    const service = new WalletAddressService();

    expect(service.normalize("0x00000000000000000000000000000000000000A1")).toBe("0x00000000000000000000000000000000000000a1");
    expect(() => service.normalize("not-a-wallet")).toThrow(BadRequestException);
  });

  it("verifies a signed nonce, links the wallet, and marks nonce used", async () => {
    const account = privateKeyToAccount("0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
    const walletAddress = account.address.toLowerCase();
    const message = "AfroTrace wallet verification\nNonce: test";
    const signature = await account.signMessage({ message });
    const nonce = { id: "nonce_1", userId: "user_1", walletAddress, nonce: "nonce_1", message, expiresAt: new Date(Date.now() + 60_000), usedAt: null };
    const actor = { id: "user_1", walletAddress: null };
    const walletNonceRepository = {
      findUsableForUpdate: jest.fn().mockResolvedValue(nonce),
      save: jest.fn().mockResolvedValue(nonce),
    };
    const userRepository = {
      findByWalletAddress: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockResolvedValue(actor),
    };
    const service = new VerifyWalletSignatureService(
      walletNonceRepository as never,
      new WalletAddressService(),
      userRepository as never,
      { runInTransaction: jest.fn((callback) => callback({})) } as never,
      { write: jest.fn().mockResolvedValue(undefined) } as never,
      { queue: jest.fn().mockResolvedValue(undefined) } as never,
    );

    await expect(service.execute(actor as never, { walletAddress, signature, nonce: "nonce_1", message })).resolves.toEqual({
      userId: "user_1",
      walletAddress,
      linked: true,
    });
    expect(actor.walletAddress).toBe(walletAddress);
    expect(nonce.usedAt).toBeInstanceOf(Date);
  });

  it("blocks linking a wallet owned by another user", async () => {
    const account = privateKeyToAccount("0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
    const walletAddress = account.address.toLowerCase();
    const message = "AfroTrace wallet verification\nNonce: test";
    const signature = await account.signMessage({ message });
    const service = new VerifyWalletSignatureService(
      {
        findUsableForUpdate: jest.fn().mockResolvedValue({ userId: "user_1", walletAddress, nonce: "nonce_1", message, expiresAt: new Date(Date.now() + 60_000), usedAt: null }),
        save: jest.fn(),
      } as never,
      new WalletAddressService(),
      { findByWalletAddress: jest.fn().mockResolvedValue({ id: "other_user" }), save: jest.fn() } as never,
      { runInTransaction: jest.fn((callback) => callback({})) } as never,
      { write: jest.fn() } as never,
      { queue: jest.fn() } as never,
    );

    await expect(service.execute({ id: "user_1" } as never, { walletAddress, signature, nonce: "nonce_1", message })).rejects.toBeInstanceOf(ConflictException);
  });
});
