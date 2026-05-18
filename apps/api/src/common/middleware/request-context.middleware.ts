import { randomUUID } from "node:crypto";
import type { NextFunction, Response } from "express";
import { requestHeaders } from "@afrotrace/shared-utils";
import { RequestContextService } from "../request-context/request-context.service";
import type { RequestContextRequest } from "../request-context/request-context.types";

export type RequestWithContext = RequestContextRequest;

function readHeader(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function requestContextMiddleware(
  request: RequestWithContext,
  response: Response,
  next: NextFunction,
) {
  const requestId = readHeader(request.headers[requestHeaders.requestId]) ?? `req_${randomUUID()}`;
  const correlationId =
    readHeader(request.headers[requestHeaders.correlationId]) ?? `corr_${randomUUID()}`;

  request.requestId = requestId;
  request.correlationId = correlationId;
  request.ipAddress = request.ip;
  request.userAgent = readHeader(request.headers["user-agent"]);
  response.setHeader(requestHeaders.requestId, requestId);
  response.setHeader(requestHeaders.correlationId, correlationId);

  RequestContextService.run(
    {
      requestId,
      correlationId,
      ipAddress: request.ipAddress,
      userAgent: request.userAgent,
    },
    next,
  );
}
