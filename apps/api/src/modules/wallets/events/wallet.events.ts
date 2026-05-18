export const WalletEvents = {
  Linked: "wallet.linked",
  Unlinked: "wallet.unlinked",
} as const;

export type WalletLinkedEvent = {
  userId: string;
  walletAddress: string;
  actorId: string;
  requestId?: string;
};

export type WalletUnlinkedEvent = WalletLinkedEvent;
