export class ProblemException extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly title: string,
    public readonly fields?: Record<string, string>,
    public readonly headers?: Record<string, string>,
  ) {
    super(title);
  }
}

export const Problems = {
  malformed: (code = 'malformed_request', title = 'Malformed request') =>
    new ProblemException(400, code, title),
  unauthenticated: () =>
    new ProblemException(401, 'unauthenticated', 'Authentication required'),
  invalidCredentials: () =>
    new ProblemException(401, 'invalid_credentials', 'Sign-in failed'),
  stepUpFailed: () =>
    new ProblemException(401, 'step_up_failed', 'Fresh verification failed'),
  forbidden: (code = 'forbidden', title = 'Not allowed') =>
    new ProblemException(403, code, title),
  csrf: () => new ProblemException(403, 'csrf_rejected', 'Request rejected'),
  notFound: () => new ProblemException(404, 'not_found', 'Not found'),
  conflict: (code: string, title: string) =>
    new ProblemException(409, code, title),
  preconditionFailed: (etag?: string) =>
    new ProblemException(
      412,
      'version_mismatch',
      'The resource changed. Read it again.',
      undefined,
      etag ? { ETag: etag } : undefined,
    ),
  preconditionRequired: (
    code = 'if_match_required',
    title = 'If-Match header required',
  ) => new ProblemException(428, code, title),
  validation: (fields: Record<string, string>) =>
    new ProblemException(422, 'validation_failed', 'Invalid fields', fields),
  rule: (code: string, title: string, fields?: Record<string, string>) =>
    new ProblemException(422, code, title, fields),
  rateLimited: (retryAfterSeconds: number, code = 'rate_limited') =>
    new ProblemException(
      429,
      code,
      'Too many attempts. Try again later.',
      undefined,
      {
        'Retry-After': String(Math.max(1, Math.ceil(retryAfterSeconds))),
      },
    ),
  unavailable: (code: string, title: string) =>
    new ProblemException(503, code, title),
};
