import { describe, expect, it } from "vitest";
import { ApiRequestError } from "./api";
import { formatErrorForToast } from "./toast-store";

describe("formatErrorForToast", () => {
  it("uses API error message and approval check details", () => {
    const error = new ApiRequestError("Artwork verification requirements are not complete.", 400, {
      success: false,
      error: {
        code: "ARTWORK_VERIFICATION_REQUIREMENTS_NOT_MET",
        message: "Artwork verification requirements are not complete.",
        details: {
          requirements: [
            { code: "artist_verified", label: "Artist verified", passed: true, details: [] },
            { code: "metadata_complete", label: "Metadata complete", passed: false, details: ["Category or taxonomy metadata is missing."] },
            { code: "duplicate_check_passed", label: "Duplicate check passed", passed: false, details: ["Duplicate check is flagged for review."] },
          ],
        },
      },
    });

    expect(formatErrorForToast(error)).toEqual({
      title: "Artwork verification requirements are not complete.",
      description: "Missing: Category or taxonomy metadata is missing. Duplicate check is flagged for review.",
    });
  });

  it("prefers explicit API blocking reasons when present", () => {
    const error = new ApiRequestError("Artwork verification requirements are not complete.", 400, {
      success: false,
      error: {
        code: "ARTWORK_VERIFICATION_REQUIREMENTS_NOT_MET",
        message: "Artwork verification requirements are not complete.",
        details: {
          blockingReasons: ["AI metadata review is incomplete.", "Duplicate check has not run."],
        },
      },
    });

    expect(formatErrorForToast(error)).toEqual({
      title: "Artwork verification requirements are not complete.",
      description: "Missing: AI metadata review is incomplete. Duplicate check has not run.",
    });
  });

  it("falls back to normal Error messages", () => {
    expect(formatErrorForToast(new Error("Wallet rejected the signature."))).toEqual({
      title: "Wallet rejected the signature.",
    });
  });
});
