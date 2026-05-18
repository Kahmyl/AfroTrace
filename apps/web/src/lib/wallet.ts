import { getAddress, isAddress } from "viem";

export type EthereumProvider = {
  request: <T>(input: { method: string; params?: unknown[] }) => Promise<T>;
};

type WalletErrorLike = {
  code?: number | string;
  message?: string;
};

export class WalletClientError extends Error {
  code?: number | string;

  constructor(message: string, code?: number | string) {
    super(message);
    this.name = "WalletClientError";
    this.code = code;
  }
}

export function getInjectedEthereumProvider() {
  return (window as unknown as { ethereum?: EthereumProvider }).ethereum ?? null;
}

export function normalizeWalletAddress(address: string) {
  const trimmed = address.trim();
  if (!isAddress(trimmed)) {
    throw new WalletClientError("The selected wallet address is invalid.");
  }

  return getAddress(trimmed);
}

export function shortWalletAddress(address: string) {
  const normalized = normalizeWalletAddress(address);
  return `${normalized.slice(0, 6)}...${normalized.slice(-4)}`;
}

export async function getConnectedWalletAccount(provider = getInjectedEthereumProvider()) {
  if (!provider) return null;

  const accounts = await provider.request<string[]>({ method: "eth_accounts" });
  return accounts[0] ? normalizeWalletAddress(accounts[0]) : null;
}

export async function requestWalletAccount(provider = getInjectedEthereumProvider()) {
  if (!provider) {
    throw new WalletClientError("No browser wallet was detected. Install or enable MetaMask, then try again.");
  }

  try {
    const accounts = await provider.request<string[]>({ method: "eth_requestAccounts" });
    if (!accounts[0]) {
      throw new WalletClientError("No wallet account was selected.");
    }

    return normalizeWalletAddress(accounts[0]);
  } catch (error) {
    throw mapWalletError(error);
  }
}

export async function signWalletMessage(message: string, walletAddress: string, provider = getInjectedEthereumProvider()) {
  if (!provider) {
    throw new WalletClientError("No browser wallet was detected. Install or enable MetaMask, then try again.");
  }

  const normalizedAddress = normalizeWalletAddress(walletAddress);

  try {
    return await provider.request<string>({
      method: "personal_sign",
      params: [message, normalizedAddress],
    });
  } catch (error) {
    throw mapWalletError(error);
  }
}

function mapWalletError(error: unknown) {
  const walletError = error as WalletErrorLike;

  if (walletError.code === 4001) {
    return new WalletClientError("Wallet request was cancelled.", walletError.code);
  }

  if (walletError.code === -32002) {
    return new WalletClientError("A wallet request is already open. Check your wallet extension.", walletError.code);
  }

  if (walletError.code === 4100 || /not been authorized/i.test(walletError.message ?? "")) {
    return new WalletClientError("This site is not authorized for that wallet account. Connect the account in your wallet, then try again.", walletError.code);
  }

  if (/locked/i.test(walletError.message ?? "")) {
    return new WalletClientError("Your wallet appears to be locked. Unlock it, then try again.", walletError.code);
  }

  return new WalletClientError(walletError.message ?? "The wallet request failed.", walletError.code);
}
