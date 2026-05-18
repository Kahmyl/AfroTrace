import { describe, expect, it } from "vitest";
import { API_GLOBAL_PREFIX, deadLetterQueuePolicy, formatHealthStatus } from "./index";

describe("shared setup constants", () => {
  it("returns a standard health response", () => {
    expect(formatHealthStatus("api")).toEqual({ status: "ok", service: "api" });
  });

  it("defines the v1 API prefix", () => {
    expect(API_GLOBAL_PREFIX).toBe("api/v1");
  });

  it("defines a bounded dead-letter retry policy", () => {
    expect(deadLetterQueuePolicy.attempts).toBeGreaterThan(1);
  });
});
