import { HttpException, HttpStatus } from "@nestjs/common";
import type { ErrorCode } from "./error-codes";

export type DomainExceptionOptions = {
  code: ErrorCode;
  message: string;
  status?: HttpStatus;
  details?: unknown;
};

export class DomainException extends HttpException {
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(options: DomainExceptionOptions) {
    const status = options.status ?? HttpStatus.BAD_REQUEST;

    super(
      {
        code: options.code,
        message: options.message,
        details: options.details,
      },
      status,
    );

    this.code = options.code;
    this.details = options.details;
  }
}
