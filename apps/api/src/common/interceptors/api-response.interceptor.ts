import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { map, Observable } from "rxjs";
import type { ApiSuccessResponse } from "../http/api-response.interface";
import type { RequestContextRequest } from "../request-context/request-context.types";

@Injectable()
export class ApiResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiSuccessResponse> {
    const request = context.switchToHttp().getRequest<RequestContextRequest>();

    return next.handle().pipe(
      map((data: unknown) => ({
        success: true,
        data,
        requestId: request.requestId ?? "req_unavailable",
      })),
    );
  }
}
