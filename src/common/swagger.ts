import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { AuthConfig } from '../auth/auth.config.js';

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
  const doc = new DocumentBuilder()
    .setTitle('Lewis Jewelry API')
    .setDescription(
      'Development docs. Sign in with POST /sessions/otp-requests, then POST /sessions with the code ' +
        'printed in the server log (SMS_PROVIDER=console). The page then sends the cookie and CSRF token for you.',
    )
    .setVersion('1.0')
    .addCookieAuth(
      cfg.sessionCookie,
      { type: 'apiKey', in: 'cookie', name: cfg.sessionCookie },
      'staff',
    )
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc), {
    jsonDocumentUrl: 'docs-json',
    customJsStr: CSRF_AUTOFILL,
    swaggerOptions: { persistAuthorization: true, tryItOutEnabled: true },
  });
}
