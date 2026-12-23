import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';

/** Header turns frosted-ivory once the hero has scrolled past (or off the home page). */
export function useHeaderSolid(headerHeight: number) {
  const { pathname } = useLocation();
  const [past, setPast] = useState(false);

  useEffect(() => {
    if (pathname !== '/') return;
    let raf = 0;
    const check = () => {
      raf = 0;
      const hero = document.getElementById('hero');
      setPast(!hero || window.scrollY > hero.offsetHeight - headerHeight - 8);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pathname, headerHeight]);

  return pathname !== '/' || past;
}
