import { HttpException, HttpStatus } from '@nestjs/common';

export class CustomHttpException extends HttpException {
  constructor(
    message: string,
    statusCode: HttpStatus,
    private readonly errorCode?: string,
  ) {
    super(
      {
        message: message,
        errorCode: errorCode,
      },
      statusCode,
    );
  }
}
