import { describe, expect, it, vi } from "vitest";
import { getConnectedWalletAccount, requestWalletAccount, signWalletMessage, WalletClientError } from "./wallet";

const checksumAddress = "0x85C5eCFD4200DCfe7adDc95309718AfFe9dFAb32";

describe("wallet client", () => {
  it("normalizes the connected account returned by the wallet", async () => {
    const provider = {
      request: vi.fn().mockResolvedValue(["0x85c5ecfd4200dcfe7addc95309718affe9dfab32"]),
    };

    await expect(getConnectedWalletAccount(provider)).resolves.toBe(checksumAddress);
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_accounts" });
  });

  it("requests an account from the wallet when linking", async () => {
    const provider = {
      request: vi.fn().mockResolvedValue(["0x85c5ecfd4200dcfe7addc95309718affe9dfab32"]),
    };

    await expect(requestWalletAccount(provider)).resolves.toBe(checksumAddress);
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_requestAccounts" });
  });

  it("uses personal_sign with message then selected address", async () => {
    const provider = {
      request: vi.fn().mockResolvedValue("0xsignature"),
    };

    await expect(signWalletMessage("Verify AfroTrace", "0x85c5ecfd4200dcfe7addc95309718affe9dfab32", provider)).resolves.toBe("0xsignature");
    expect(provider.request).toHaveBeenCalledWith({
      method: "personal_sign",
      params: ["Verify AfroTrace", checksumAddress],
    });
  });

  it("maps rejected wallet requests to a clear product error", async () => {
    const provider = {
      request: vi.fn().mockRejectedValue({ code: 4001, message: "User rejected the request." }),
    };

    await expect(requestWalletAccount(provider)).rejects.toMatchObject({
      message: "Wallet request was cancelled.",
      code: 4001,
    } satisfies Partial<WalletClientError>);
  });
});
