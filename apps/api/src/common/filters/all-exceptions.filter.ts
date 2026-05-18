import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import type { ApiErrorResponse } from "@afrotrace/shared-types";
import type { RequestContextRequest } from "../request-context/request-context.types";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestContextRequest>();
    const response = http.getResponse();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const code =
      typeof exceptionResponse === "object" &&
      exceptionResponse !== null &&
      "code" in exceptionResponse &&
      typeof exceptionResponse.code === "string"
        ? exceptionResponse.code
        : status === HttpStatus.INTERNAL_SERVER_ERROR
          ? "INTERNAL_SERVER_ERROR"
          : "REQUEST_FAILED";
    const message = exception instanceof Error ? exception.message : "Internal server error";

    const body: ApiErrorResponse = {
      statusCode: status,
      code,
      message,
      requestId: request.requestId ?? "req_unavailable",
    };

    response.status(status).json(body);
  }
}
