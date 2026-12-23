import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { SectionId } from '@/config/site';

/** Smooth-scrolls to a home-page section, navigating home first when needed. */
export function useSectionNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return useCallback(
    (id: SectionId | 'top') => {
      if (pathname !== '/') {
        void navigate(id === 'top' ? '/' : `/#${id}`);
        return;
      }
      if (id === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        history.replaceState(null, '', '/');
        return;
      }
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', `#${id}`);
    },
    [pathname, navigate],
  );
}
