import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";

type RateLimitPolicy = {
  name: string;
  ttlMs: number;
  limit: number;
};

type Bucket = {
  resetAt: number;
  count: number;
};

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { actorId?: string }>();
    const response = http.getResponse<Response>();
    const policy = this.selectPolicy(request);
    const now = Date.now();
    const key = `${policy.name}:${request.actorId ?? request.ip ?? "unknown"}`;
    const bucket = this.buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + policy.ttlMs });
      writeHeaders(response, policy, now + policy.ttlMs, policy.limit - 1);
      this.prune(now);
      return true;
    }

    bucket.count += 1;
    const remaining = Math.max(0, policy.limit - bucket.count);
    writeHeaders(response, policy, bucket.resetAt, remaining);

    if (bucket.count > policy.limit) {
      throw new HttpException({
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please retry after the current rate limit window resets.",
        details: { policy: policy.name, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) },
      }, HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }

  private selectPolicy(request: Request): RateLimitPolicy {
    const path = request.path;
    const method = request.method.toUpperCase();
    const ttlMs = this.config.get<number>("rateLimit.ttlMs", 60_000);

    if (path.startsWith("/api/v1/auth")) return { name: "auth", ttlMs, limit: this.config.get<number>("rateLimit.authLimit", 20) };
    if (path.startsWith("/api/v1/admin") || path.includes("/admin")) return { name: "admin", ttlMs, limit: this.config.get<number>("rateLimit.adminLimit", 60) };
    if (path.includes("/wallets")) return { name: "wallet", ttlMs, limit: this.config.get<number>("rateLimit.walletLimit", 30) };
    if (path.includes("/blockchain") && method !== "GET") return { name: "blockchain_mutation", ttlMs, limit: this.config.get<number>("rateLimit.blockchainLimit", 20) };
    if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) return { name: "mutation", ttlMs, limit: this.config.get<number>("rateLimit.mutationLimit", 60) };
    return { name: "default", ttlMs, limit: this.config.get<number>("rateLimit.defaultLimit", 300) };
  }

  private prune(now: number): void {
    if (this.buckets.size < 10_000) return;
    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}

function writeHeaders(response: Response, policy: RateLimitPolicy, resetAt: number, remaining: number): void {
  response.setHeader("x-ratelimit-policy", policy.name);
  response.setHeader("x-ratelimit-limit", String(policy.limit));
  response.setHeader("x-ratelimit-remaining", String(remaining));
  response.setHeader("x-ratelimit-reset", String(Math.ceil(resetAt / 1000)));
}
