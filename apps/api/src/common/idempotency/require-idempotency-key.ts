import { BadRequestException } from "@nestjs/common";

export function requireIdempotencyKey(key: string | undefined): string {
  if (!key?.trim()) {
    throw new BadRequestException({
      code: "IDEMPOTENCY_KEY_REQUIRED",
      message: "This operation requires an idempotency-key header.",
    });
  }

  return key.trim();
}
