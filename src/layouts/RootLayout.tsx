import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence, m } from 'motion/react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Overlays } from '@/components/layout/Overlays';

export function RootLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const isHome = location.pathname === '/';

  return (
    <>
      <a href="#main" className="sr-only z-[300] bg-ink px-4 py-3 text-ivory focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <Header />
      <AnimatePresence mode="wait" initial={false} onExitComplete={() => !location.hash && window.scrollTo({ top: 0, behavior: 'instant' })}>
        <m.main
          id="main"
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          {outlet}
        </m.main>
      </AnimatePresence>
      <div className={isHome ? '[&>footer]:!mt-0' : undefined}>
        <Footer />
      </div>
      <Overlays />
    </>
  );
}
