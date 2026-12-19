import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ProblemException } from './problem.js';
import type { AppRequest } from './request-context.js';

const TITLES: Record<number, [string, string]> = {
  400: ['malformed_request', 'Malformed request'],
  401: ['unauthenticated', 'Authentication required'],
  403: ['forbidden', 'Not allowed'],
  404: ['not_found', 'Not found'],
  405: ['method_not_allowed', 'Method not allowed'],
  409: ['conflict', 'Conflict'],
  413: ['payload_too_large', 'Payload too large'],
  415: ['unsupported_media_type', 'Unsupported media type'],
  422: ['validation_failed', 'Invalid fields'],
  429: ['rate_limited', 'Too many requests'],
};

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<AppRequest>();
    const requestId = req.requestId ?? 'unknown';

    let status = 500;
    let code = 'internal_error';
    let title = 'Unexpected internal failure';
    let fields: Record<string, string> | undefined;
    let headers: Record<string, string> | undefined;

    if (exception instanceof ProblemException) {
      ({ status, code, title, fields, headers } = exception);
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      [code, title] = TITLES[status] ?? ['http_error', 'Request failed'];
    } else if (isHttpLike(exception)) {
      status = exception.status ?? exception.statusCode ?? 400;
      [code, title] = TITLES[status] ?? [
        'malformed_request',
        'Malformed request',
      ];
    } else {
      this.logger.error(
        `Unhandled error on ${req.method} ${req.originalUrl} (request ${requestId})`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    if (status >= 500 && status !== 500) {
      this.logger.error(
        `${status} on ${req.method} ${req.originalUrl} (request ${requestId})`,
      );
    }

    for (const [k, v] of Object.entries(headers ?? {})) res.setHeader(k, v);
    res.setHeader('Cache-Control', 'no-store');
    res
      .status(status)
      .type('application/problem+json')
      .json({
        type: `urn:lewis:problem:${code}`,
        title,
        status,
        code,
        requestId,
        ...(fields ? { fields } : {}),
      });
  }
}

function isHttpLike(e: unknown): e is { status?: number; statusCode?: number } {
  return (
    typeof e === 'object' &&
    e !== null &&
    (typeof (e as { status?: unknown }).status === 'number' ||
      typeof (e as { statusCode?: unknown }).statusCode === 'number')
  );
}
