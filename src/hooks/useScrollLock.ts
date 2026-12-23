import { useEffect } from 'react';

let locks = 0;

/** Ref-counted body scroll lock, safe with stacked overlays. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    locks += 1;
    document.body.classList.add('scroll-lock');
    return () => {
      locks -= 1;
      if (locks === 0) document.body.classList.remove('scroll-lock');
    };
  }, [active]);
}
