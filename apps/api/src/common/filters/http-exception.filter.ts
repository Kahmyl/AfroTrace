import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import { ErrorCodes } from "../exceptions/error-codes";
import type { ApiErrorResponse } from "../http/api-response.interface";
import type { RequestContextRequest } from "../request-context/request-context.types";

function readExceptionBody(exception: HttpException): { code?: string; message?: string; details?: unknown } {
  const response = exception.getResponse();

  if (typeof response === "object" && response !== null) {
    return response as { code?: string; message?: string; details?: unknown };
  }

  return { message: String(response) };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestContextRequest>();
    const response = http.getResponse();
    const isHttpException = exception instanceof HttpException;
    const status = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionBody = isHttpException ? readExceptionBody(exception) : {};
    const message =
      status === HttpStatus.INTERNAL_SERVER_ERROR
        ? "Internal server error"
        : exceptionBody.message ?? (exception instanceof Error ? exception.message : "Request failed");

    const body: ApiErrorResponse = {
      success: false,
      error: {
        code:
          exceptionBody.code ??
          (status === HttpStatus.INTERNAL_SERVER_ERROR ? ErrorCodes.InternalServerError : ErrorCodes.RequestFailed),
        message,
        details: exceptionBody.details,
      },
      requestId: request.requestId ?? "req_unavailable",
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error({
        message: "Unhandled API exception",
        requestId: request.requestId,
        correlationId: request.correlationId,
        method: request.method,
        path: request.path,
        actorId: request.actorId,
        error: exception instanceof Error ? exception.message : String(exception),
        stack: exception instanceof Error && process.env.NODE_ENV !== "production" ? exception.stack : undefined,
      });
    } else if (status === HttpStatus.TOO_MANY_REQUESTS || status === HttpStatus.UNAUTHORIZED || status === HttpStatus.FORBIDDEN) {
      this.logger.warn({
        message: "API request rejected",
        requestId: request.requestId,
        correlationId: request.correlationId,
        method: request.method,
        path: request.path,
        actorId: request.actorId,
        statusCode: status,
        code: body.error.code,
      });
    }

    response.status(status).json(body);
  }
}
