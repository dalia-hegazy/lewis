import { createBrowserRouter } from 'react-router';
import { RootLayout } from '@/layouts/RootLayout';
import HomePage from '@/pages/HomePage';
import { RouteError } from './RouteError';

/** Home ships in the entry chunk (it is the LCP route); secondary pages are lazy chunks. */
export const router = createBrowserRouter([
  {
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, Component: HomePage },
      { path: 'help/:topic', lazy: () => import('@/pages/HelpPage').then((m) => ({ Component: m.default })) },
      { path: '*', lazy: () => import('@/pages/NotFoundPage').then((m) => ({ Component: m.default })) },
    ],
  },
]);
