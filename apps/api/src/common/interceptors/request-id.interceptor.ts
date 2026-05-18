import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { Observable } from "rxjs";
import { requestHeaders } from "@afrotrace/shared-utils";
import type { RequestContextRequest } from "../request-context/request-context.types";

@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestContextRequest>();
    const response = http.getResponse();

    request.requestId ??= "req_unavailable";
    request.correlationId ??= request.requestId;
    response.setHeader(requestHeaders.requestId, request.requestId);
    response.setHeader(requestHeaders.correlationId, request.correlationId);

    return next.handle();
  }
}
