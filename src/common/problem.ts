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
  malformed: () => new ProblemException(400, 'malformed_request', 'Malformed request'),
  unauthenticated: () =>
    new ProblemException(401, 'unauthenticated', 'Authentication required'),
  invalidCredentials: () =>
    new ProblemException(401, 'invalid_credentials', 'Sign-in failed'),
  forbidden: () => new ProblemException(403, 'forbidden', 'Not allowed'),
  csrf: () => new ProblemException(403, 'csrf_rejected', 'Request rejected'),
  validation: (fields: Record<string, string>) =>
    new ProblemException(422, 'validation_failed', 'Invalid fields', fields),
  rateLimited: (retryAfterSeconds: number, code = 'rate_limited') =>
    new ProblemException(
      429,
      code,
      'Too many attempts. Try again later.',
      undefined,
      { 'Retry-After': String(Math.max(1, Math.ceil(retryAfterSeconds))) },
    ),
};
