import { Logger, ValidationError, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { loadAuthConfig } from './auth/auth.config.js';
import { Problems } from './common/problem.js';
import { ProblemFilter } from './common/problem.filter.js';
import { requestIdMiddleware } from './common/request-context.js';
import { setupSwagger } from './common/swagger.js';

function flatten(
  errors: ValidationError[],
  prefix = '',
  out: Record<string, string> = {},
) {
  for (const e of errors) {
    if (Object.keys(out).length >= 30) break;
    const key = prefix + e.property;
    const first = e.constraints ? Object.values(e.constraints)[0] : undefined;
    if (first) out[key] = first.slice(0, 200);
    if (e.children?.length) flatten(e.children, `${key}.`, out);
  }
  return out;
}

function parseTrustProxy(raw: string | undefined): boolean | number | string {
  if (!raw || raw === 'false') return false;
  if (raw === 'true') return true;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw; // e.g. "loopback, 10.0.0.0/8"
}

export function configureApp(app: NestExpressApplication): void {
  const cfg = loadAuthConfig();

  app.setGlobalPrefix('api/v1');
  app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));
  if (cfg.production && !process.env.TRUST_PROXY) {
    new Logger('Config').warn(
      'TRUST_PROXY is not set. Behind a proxy, req.ip will be wrong.',
    );
  }
  app.use(requestIdMiddleware);

  if (!cfg.production) {
    setupSwagger(app, cfg);
    new Logger('Docs').log('Swagger UI enabled at /docs (development only)');
  }

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: cfg.allowedOrigins,
    credentials: true,
    allowedHeaders: [
      'Content-Type',
      'X-CSRFToken',
      'If-Match',
      'Idempotency-Key',
    ],
    exposedHeaders: ['ETag', 'Retry-After', 'X-Request-Id'],
    maxAge: 600,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true, 
      transform: true,
      stopAtFirstError: true,
      exceptionFactory: (errors) => Problems.validation(flatten(errors)),
    }),
  );
  app.useGlobalFilters(new ProblemFilter());
}
