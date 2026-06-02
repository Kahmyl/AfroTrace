import { BadRequestException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { RateLimitGuard } from "../src/common/guards/rate-limit.guard";
import { requireIdempotencyKey } from "../src/common/idempotency/require-idempotency-key";

describe("production hardening primitives", () => {
  it("requires idempotency keys on critical mutations", () => {
    expect(() => requireIdempotencyKey(undefined)).toThrow(BadRequestException);
    expect(requireIdempotencyKey(" key-1 ")).toBe("key-1");
  });

  it("rate limits by selected route policy", () => {
    const guard = new RateLimitGuard(
      new ConfigService({
        rateLimit: {
          ttlMs: 60_000,
          defaultLimit: 100,
          authLimit: 1,
          adminLimit: 10,
          mutationLimit: 10,
          walletLimit: 10,
          blockchainLimit: 10,
        },
      }),
    );
    const response = { setHeader: jest.fn() };
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ path: "/api/v1/auth/login", method: "POST", ip: "127.0.0.1" }),
        getResponse: () => response,
      }),
    };

    expect(guard.canActivate(context as never)).toBe(true);
    expect(() => guard.canActivate(context as never)).toThrow("Too many requests");
    expect(response.setHeader).toHaveBeenCalledWith("x-ratelimit-policy", "auth");
  });
});
