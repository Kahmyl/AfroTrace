import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { requestHeaders } from "@afrotrace/shared-utils";
import type { RequestWithContext } from "../middleware/request-context.middleware";

export const IdempotencyKey = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<RequestWithContext>();
  const value = request.headers[requestHeaders.idempotencyKey];
  return Array.isArray(value) ? value[0] : value;
});
