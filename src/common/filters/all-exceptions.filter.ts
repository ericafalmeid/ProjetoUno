import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: HttpStatus;
    let error: string;
    let message: string;
    let errorCode: string | undefined;

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse() as {
        message: string;
        errorCode?: string;
      };

      status = exception.getStatus();
      error = HttpStatus[status];
      message = exceptionResponse.message || exception.message;
      errorCode = exceptionResponse.errorCode;
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      error = 'Internal server error';
      message = 'Internal error';
      errorCode = 'INTERNAL_SERVER_ERROR';
    }

    const errorResponse = {
      statusCode: status,
      error: error,
      timestamp: new Date().toISOString(),
      path: request.url,
      message: message,
      errorCode: errorCode,
    };

    this.logger.error(
      `HTTP Status: ${status} | Error: ${message}`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    response.status(status).json(errorResponse);
  }
}
