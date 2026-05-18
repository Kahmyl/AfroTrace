import { describe, expect, it } from "vitest";
import { isArtworkMintEligible } from "./MintIntentPanel";

describe("mint action eligibility", () => {
  it("allows approved or listed artwork that is not already minted", () => {
    expect(isArtworkMintEligible({ id: "artwork-1", status: "approved", mintStatus: "not_minted" })).toBe(true);
    expect(isArtworkMintEligible({ id: "artwork-1", status: "listed", mintStatus: "tx_submitted" })).toBe(true);
  });

  it("blocks review, rejected, and already minted artwork", () => {
    expect(isArtworkMintEligible({ id: "artwork-1", status: "pending_review", mintStatus: "not_minted" })).toBe(false);
    expect(isArtworkMintEligible({ id: "artwork-1", status: "rejected", mintStatus: "not_minted" })).toBe(false);
    expect(isArtworkMintEligible({ id: "artwork-1", status: "approved", mintStatus: "minted" })).toBe(false);
  });
});
