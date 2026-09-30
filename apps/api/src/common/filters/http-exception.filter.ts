import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/node';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse = exception instanceof HttpException ? exception.getResponse() : null;

    // Erro não-HTTP (bug, falha de infra): mensagem genérica no body — a
    // mensagem real pode conter detalhes internos (SQL, paths) e vai só pro log.
    const message =
      typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? ((exceptionResponse as Record<string, unknown>)['message'] ?? 'Internal server error')
        : 'Internal server error';

    if (status >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} - ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
      // Sentry só reporta erro inesperado (500+); init é env-gated no main.ts.
      if (process.env.SENTRY_DSN) Sentry.captureException(exception);
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
      // Código de máquina para o front reagir sem depender do texto
      // (ex.: BILLING_LOCKED → leva à tela de assinatura).
      ...(typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        typeof (exceptionResponse as Record<string, unknown>)['code'] === 'string' && {
          code: (exceptionResponse as Record<string, unknown>)['code'],
        }),
      ...(typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'errors' in (exceptionResponse as object) && {
          errors: (exceptionResponse as Record<string, unknown>)['errors'],
        }),
    });
  }
}
