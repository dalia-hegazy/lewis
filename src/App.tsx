import { QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion, MotionConfig } from 'motion/react';
import { RouterProvider } from 'react-router';
import { queryClient } from '@/services/queryClient';
import { router } from '@/routes/router';

const loadMotionFeatures = () => import('@/lib/motionFeatures').then((m) => m.default);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Honour prefers-reduced-motion for every Motion animation. */}
      <LazyMotion features={loadMotionFeatures} strict>
        <MotionConfig reducedMotion="user">
          <RouterProvider router={router} />
        </MotionConfig>
      </LazyMotion>
    </QueryClientProvider>
  );
}
