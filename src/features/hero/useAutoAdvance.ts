import { useEffect, useRef } from 'react';

/**
 * Calls `next` after `delay`, restarting whenever `key` changes.
 * Pauses while the tab is hidden and when disabled (reduced motion).
 */
export function useAutoAdvance(key: number, delay: number, next: () => void, enabled: boolean) {
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });

  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    let remaining = delay;
    let started = performance.now();
    const start = () => {
      started = performance.now();
      timer = window.setTimeout(() => nextRef.current(), remaining);
    };
    const onVis = () => {
      if (document.hidden) {
        window.clearTimeout(timer);
        remaining = Math.max(0, remaining - (performance.now() - started));
      } else start();
    };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [key, delay, enabled]);
}
