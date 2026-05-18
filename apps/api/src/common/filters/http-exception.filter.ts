import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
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
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestContextRequest>();
    const response = http.getResponse();
    const isHttpException = exception instanceof HttpException;
    const status = isHttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionBody = isHttpException ? readExceptionBody(exception) : {};
    const message =
      exceptionBody.message ??
      (exception instanceof Error ? exception.message : "Internal server error");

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

    response.status(status).json(body);
  }
}
