import { describe, expect, it } from "vitest";
import {
  getApprovalRequirementRows,
  getArtistReviewActionNames,
  getArtworkReviewActionNames,
  getOrderActionNames,
  getUserStatusActionNames,
} from "./AdminPages";

describe("admin action availability", () => {
  it("only exposes artist review actions while artist verification is open", () => {
    expect(getArtistReviewActionNames({ verificationStatus: "pending" })).toEqual(["approve", "reject"]);
    expect(getArtistReviewActionNames({ verificationStatus: "under_review" })).toEqual(["approve", "reject"]);
    expect(getArtistReviewActionNames({ verificationStatus: "verified" })).toEqual([]);
    expect(getArtistReviewActionNames({ verificationStatus: "rejected" })).toEqual([]);
  });

  it("hides artwork review actions after artwork leaves pending review", () => {
    expect(
      getArtworkReviewActionNames(
        { status: "pending_review" },
        { verification: { id: "verification-1", artworkId: "artwork-1", status: "flagged" }, duplicateCheck: { id: "duplicate-1", status: "flagged" }, checks: { canApprove: true } },
      ),
    ).toEqual(["approve", "clearDuplicate", "flag", "reject"]);

    expect(
      getArtworkReviewActionNames(
        { status: "approved" },
        { verification: { id: "verification-1", artworkId: "artwork-1", status: "flagged" }, duplicateCheck: { id: "duplicate-1", status: "flagged" } },
      ),
    ).toEqual([]);
  });

  it("does not expose approve when backend checks are incomplete", () => {
    expect(
      getArtworkReviewActionNames(
        { status: "pending_review" },
        { verification: { id: "verification-1", artworkId: "artwork-1", status: "submitted" }, duplicateCheck: { id: "duplicate-1", status: "passed" }, checks: { canApprove: false } },
      ),
    ).toEqual(["flag", "reject"]);
  });

  it("uses backend approval readiness instead of deriving approval locally", () => {
    expect(
      getArtworkReviewActionNames(
        { status: "pending_review" },
        {
          verification: { id: "verification-1", artworkId: "artwork-1", status: "submitted" },
          checks: { canApprove: true },
        },
      ),
    ).toEqual(["approve", "flag", "reject"]);

    expect(
      getArtworkReviewActionNames(
        { status: "pending_review" },
        {
          verification: { id: "verification-1", artworkId: "artwork-1", status: "submitted" },
          checks: { metadataValid: true, imageHashValid: true, duplicateCheckPassed: true, artistVerified: true },
        },
      ),
    ).toEqual(["flag", "reject"]);
  });

  it("normalizes backend approval requirements for the review panel", () => {
    expect(
      getApprovalRequirementRows({
        checks: {
          requirements: [
            { code: "artist_verified", label: "Artist verified", passed: true, details: [] },
            { code: "metadata_complete", label: "Metadata complete", passed: false, details: ["Category or taxonomy metadata is missing."] },
          ],
        },
      }),
    ).toEqual([
      { code: "artist_verified", label: "Artist verified", passed: true, details: [] },
      { code: "metadata_complete", label: "Metadata complete", passed: false, details: ["Category or taxonomy metadata is missing."] },
    ]);
  });

  it("treats category fallback as a backend-owned decision", () => {
    const verification = {
      verification: { id: "verification-1", artworkId: "artwork-1", status: "submitted" },
      metadataValidation: {
        titleValid: true,
        descriptionValid: true,
        categoryValid: false,
        imageValid: true,
        priceValid: true,
        culturalClaimsReviewed: true,
        aiMetadataReviewed: true,
        validationErrors: ["category_missing"],
      },
      imageHashes: [{ id: "hash-1", sha256Hash: "hash", imageUrl: "https://example.com/art.jpg" }],
      duplicateCheck: { id: "duplicate-1", status: "passed" },
      checks: { metadataValid: true, imageHashValid: true, duplicateCheckPassed: true, artistVerified: true, canApprove: true },
    };

    expect(getArtworkReviewActionNames({ status: "pending_review" }, verification)).toEqual(["approve", "flag", "reject"]);
  });

  it("only exposes order actions for valid payment and fulfillment transitions", () => {
    expect(getOrderActionNames({ status: "pending", paymentStatus: "unpaid" })).toEqual(["confirmPayment"]);
    expect(getOrderActionNames({ status: "confirmed", paymentStatus: "paid" })).toEqual(["complete"]);
    expect(getOrderActionNames({ status: "completed", paymentStatus: "paid" })).toEqual([]);
  });

  it("only exposes user status actions that change the current state", () => {
    expect(getUserStatusActionNames({ status: "active" })).toEqual(["suspend"]);
    expect(getUserStatusActionNames({ status: "suspended" })).toEqual(["activate"]);
    expect(getUserStatusActionNames({ status: "inactive" })).toEqual(["activate", "suspend"]);
  });
});
