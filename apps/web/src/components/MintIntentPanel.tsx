import { useState } from "react";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { api, type ApiArtwork } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import { toastError, toastSuccess } from "../lib/toast-store";

type MintableArtwork = Pick<ApiArtwork, "id" | "status" | "mintStatus">;

type MintIntentPanelProps = {
  artwork: MintableArtwork;
  invalidateQueryKeys: QueryKey[];
  allowPlatformMint?: boolean;
};

export function isArtworkMintEligible(artwork: MintableArtwork) {
  return (artwork.status === "approved" || artwork.status === "listed") && artwork.mintStatus !== "minted";
}

export function MintIntentPanel({ artwork, invalidateQueryKeys, allowPlatformMint = false }: MintIntentPanelProps) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const [preparedIntent, setPreparedIntent] = useState<{ mintIntentId: string; txHash: string; call: string } | null>(null);

  const invalidate = () => {
    for (const queryKey of invalidateQueryKeys) {
      queryClient.invalidateQueries({ queryKey });
    }
  };

  const mintIntent = useMutation({
    mutationFn: () => api.createMintIntent(token ?? "", artwork.id),
    onSuccess: (intent) => {
      setPreparedIntent({
        mintIntentId: intent.mintIntentId,
        txHash: "",
        call: `${intent.functionName}(${intent.args.map((arg) => String(arg)).join(", ")})`,
      });
      invalidate();
      toastSuccess("Mint intent created.");
    },
    onError: (error) => toastError(error, "Mint intent could not be created."),
  });

  const platformMint = useMutation({
    mutationFn: () => api.mintArtworkAsPlatform(token ?? "", artwork.id),
    onSuccess: (result) => {
      setPreparedIntent(null);
      invalidate();
      toastSuccess(`Mint transaction submitted: ${result.txHash}`);
    },
    onError: (error) => toastError(error, "Artwork could not be minted."),
  });

  const submitTx = useMutation({
    mutationFn: (input: { mintIntentId: string; txHash: string }) => api.submitMintTransaction(token ?? "", input.mintIntentId, input.txHash),
    onSuccess: () => {
      invalidate();
      toastSuccess("Mint transaction submitted.");
    },
    onError: (error) => toastError(error, "Mint transaction could not be submitted."),
  });

  if (!isArtworkMintEligible(artwork)) return null;

  return (
    <div className="grid gap-3">
      <div>
        <div className="flex flex-wrap gap-2">
          {allowPlatformMint ? (
            <button
              type="button"
              onClick={() => platformMint.mutate()}
              disabled={platformMint.isPending}
              className="rounded-md border border-zinc-950 bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {platformMint.isPending ? "Minting" : "Mint now"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => mintIntent.mutate()}
            disabled={mintIntent.isPending || platformMint.isPending}
            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-60"
          >
            {preparedIntent ? "Regenerate mint payload" : "Prepare mint"}
          </button>
        </div>
      </div>
      {preparedIntent ? (
        <div className="rounded-md bg-zinc-50 p-3 text-xs text-zinc-600">
          <p className="font-medium text-zinc-900">Mint transaction payload</p>
          <p className="mt-2 break-all">{preparedIntent.call}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              value={preparedIntent.txHash}
              onChange={(event) => setPreparedIntent((intent) => (intent ? { ...intent, txHash: event.target.value } : intent))}
              placeholder="Submitted tx hash"
              className="min-w-0 flex-1 rounded-md border border-zinc-200 px-3 py-2 text-sm sm:min-w-80"
            />
            <button
              type="button"
              onClick={() => submitTx.mutate({ mintIntentId: preparedIntent.mintIntentId, txHash: preparedIntent.txHash })}
              disabled={submitTx.isPending || preparedIntent.txHash.trim().length === 0}
              className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-60"
            >
              Submit tx
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
