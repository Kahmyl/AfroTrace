import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { Observable } from "rxjs";
import type { RequestContextRequest } from "../request-context/request-context.types";

@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<RequestContextRequest>();
    request.requestId ??= "req_unavailable";
    request.correlationId ??= request.requestId;

    return next.handle();
  }
}
