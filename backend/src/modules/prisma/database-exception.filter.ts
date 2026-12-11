import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientInitializationError,
  Prisma.PrismaClientUnknownRequestError,
  Prisma.PrismaClientRustPanicError,
  Prisma.PrismaClientValidationError,
)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  catch(error: Error, host: ArgumentsHost) {
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code
      : error instanceof Prisma.PrismaClientInitializationError ? error.errorCode : undefined;
    const safeCode = code && /^P\d{4}$/.test(code) ? code : 'unknown';
    const response = host.switchToHttp().getResponse<Response>();
    this.logger.warn(`Database request failed (${safeCode})`);
    response.status(503).setHeader('Cache-Control', 'no-store').json({
      statusCode: 503,
      message: 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại.',
    });
  }
}
