import { applyDecorators, type INestApplication } from '@nestjs/common';
import {
  ApiResponse,
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import type { AuthConfig } from '../auth/auth.config.js';
import { ProblemDto } from '../auth/dto/responses.dto.js';

/** Swagger groups, in the order the docs show them. Each route belongs to exactly one. */
export const TAGS = {
  session: 'Auth · Session & CSRF',
  customerAuth: 'Auth · Customer',
  staffAuth: 'Auth · Staff',
  catalog: 'Catalog',
  rates: 'Gold rates',
  cart: 'Cart & checkout',
  orders: 'Orders & payment',
  webhooks: 'Payment webhooks',
  opsOrders: 'Ops · Orders & dispatch',
  opsStock: 'Ops · Stock',
  opsFinance: 'Ops · Payments & refunds',
  opsPromotions: 'Ops · Promotions',
  opsCoverage: 'Ops · Coverage',
  dev: 'Development',
} as const;

const TAG_DESCRIPTIONS: Record<string, string> = {
  [TAGS.session]:
    'Start here. GET /csrf-token before any POST/PUT/PATCH/DELETE; DELETE /session signs out staff and customers.',
  [TAGS.customerAuth]:
    'Customer (buyer) accounts: register with phone + email + password (SMS and email codes), sign in with phone or email + password, reset by SMS. Cookie: buyer.',
  [TAGS.staffAuth]:
    'Staff console: login + password, then SMS code. Step-up codes for approvals. Cookie: staff.',
  [TAGS.catalog]: 'Public storefront content, products and price estimates.',
  [TAGS.rates]: 'Public live gold board.',
  [TAGS.cart]: 'Guest or customer cart, server quote and order creation.',
  [TAGS.orders]:
    'Order status, hosted payment attempts, cancellation, order history.',
  [TAGS.webhooks]:
    'Provider-to-server callbacks. Signature-verified, not for browsers.',
  [TAGS.opsOrders]:
    'Staff: order queue, transitions, review release, shipments.',
  [TAGS.opsStock]: 'Staff: stock balances and signed adjustments.',
  [TAGS.opsFinance]: 'Staff: payment ledger and maker/checker refunds.',
  [TAGS.opsPromotions]: 'Staff: promotion codes.',
  [TAGS.opsCoverage]: 'Staff: delivery coverage policies (maker/checker).',
  [TAGS.dev]: 'Development only. Absent in production.',
};

const PROBLEM_TEXT: Record<number, string> = {
  401: 'Not signed in, or sign-in failed (one answer for every reason)',
  403: 'CSRF rejected, role not allowed, or account suspended',
  404: 'Not found',
  409: 'Conflict: code wrong/used/expired, or state changed',
  412: 'If-Match does not match the current version',
  422: 'Invalid fields (see fields) or a business rule',
  428: 'If-Match or Idempotency-Key header required',
  429: 'Throttled. Wait for Retry-After seconds',
  503: 'Temporarily unavailable',
};

export const ApiProblems = (...statuses: number[]) =>
  applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: PROBLEM_TEXT[status],
        type: ProblemDto,
      }),
    ),
  );

export const CSRF_EXEMPT_EXTENSION = 'x-csrf-exempt';

const UNSAFE = ['post', 'put', 'patch', 'delete'] as const;

/** Adds the X-CSRFToken header to every unsafe operation the CSRF guard checks. */
function documentCsrf(doc: OpenAPIObject) {
  for (const item of Object.values(doc.paths)) {
    for (const method of UNSAFE) {
      const op = item[method] as
        | (NonNullable<(typeof item)[typeof method]> & Record<string, unknown>)
        | undefined;
      if (!op || op[CSRF_EXEMPT_EXTENSION]) continue;
      op.parameters = [
        ...(op.parameters ?? []),
        {
          name: 'X-CSRFToken',
          in: 'header',
          required: false,
          description:
            'Required by the server (from GET /csrf-token). This page fills it in for you.',
          schema: { type: 'string' },
        },
      ];
    }
  }
}

const CSRF_AUTOFILL = `
(function () {
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : input.url;
      var method = ((init && init.method) || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
      var sameApi = url.indexOf('/api/v1/') !== -1 && url.indexOf('/api/v1/csrf-token') === -1;
      if (sameApi && ['GET', 'HEAD', 'OPTIONS'].indexOf(method) === -1) {
        return realFetch('/api/v1/csrf-token', { credentials: 'same-origin' })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            var headers = new Headers((init && init.headers) || (typeof input !== 'string' ? input.headers : undefined));
            headers.set('X-CSRFToken', j.csrfToken);
            var next = Object.assign({}, init || {}, { headers: headers, credentials: 'same-origin' });
            return realFetch(input, next);
          });
      }
    } catch (e) { /* fall through to a normal request */ }
    return realFetch(input, init);
  };
})();
`;

export function setupSwagger(app: INestApplication, cfg: AuthConfig) {
  const builder = new DocumentBuilder()
    .setTitle('Lewis Jewelry API')
    .setDescription(
      'Development docs. All auth is cookie-based (no bearer tokens). Every POST/PUT/PATCH/DELETE needs ' +
        'the X-CSRFToken header from GET /csrf-token; this page adds it for you. SMS and email codes are ' +
        'printed in the server log (SMS_PROVIDER=console, EMAIL_PROVIDER=console).',
    )
    .setVersion('1.0')
    .addCookieAuth(
      cfg.sessionCookie,
      { type: 'apiKey', in: 'cookie', name: cfg.sessionCookie },
      'staff',
    )
    .addCookieAuth(
      cfg.buyerCookie,
      { type: 'apiKey', in: 'cookie', name: cfg.buyerCookie },
      'buyer',
    );
  for (const name of Object.values(TAGS))
    builder.addTag(name, TAG_DESCRIPTIONS[name]);

  const doc = SwaggerModule.createDocument(app, builder.build(), {
    autoTagControllers: false,
  });
  documentCsrf(doc);
  SwaggerModule.setup('docs', app, doc, {
    jsonDocumentUrl: 'docs-json',
    customJsStr: CSRF_AUTOFILL,
    swaggerOptions: {
      persistAuthorization: true,
      tryItOutEnabled: true,
      docExpansion: 'list',
    },
  });
}
