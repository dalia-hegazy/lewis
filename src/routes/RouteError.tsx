import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <div className="grid min-h-svh place-items-center bg-ivory px-6 text-center">
      <div>
        <p className="eyebrow">Something went wrong</p>
        <h1 className="h2 mb-4">We couldn’t load this page.</h1>
        <p className="mb-8 text-sm text-muted">{message}</p>
        <Link to="/" className="btn btn-solid" reloadDocument>
          Reload Lewis
        </Link>
      </div>
    </div>
  );
}
