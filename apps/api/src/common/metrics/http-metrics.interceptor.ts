import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import type { Request, Response } from "express";
import { catchError, finalize, Observable, throwError } from "rxjs";
import { MetricsService } from "./metrics.service";

@Injectable()
export class HttpMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = process.hrtime.bigint();
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    let failedStatusCode: number | undefined;

    return next.handle().pipe(
      catchError((error: unknown) => {
        failedStatusCode = typeof (error as { status?: unknown }).status === "number" ? ((error as { status: number }).status) : 500;
        return throwError(() => error);
      }),
      finalize(() => {
        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
        const route = request.route?.path ? `${request.baseUrl}${request.route.path}` : request.path;
        this.metrics.recordHttpRequest({
          method: request.method,
          route,
          statusCode: failedStatusCode ?? response.statusCode,
          durationMs,
        });
      }),
    );
  }
}
