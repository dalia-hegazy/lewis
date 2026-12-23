import { useLayoutEffect, useState, type RefObject } from 'react';

interface Box { w: number; h: number }

/**
 * Maps fractional photo coordinates onto an `object-fit: cover` box,
 * honouring object-position, and re-measures on resize.
 */
export function useSpotLayout(box: RefObject<HTMLElement | null>, natural: { width: number; height: number }, focus: readonly [number, number]) {
  const [size, setSize] = useState<Box>({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [box]);

  const k = Math.max(size.w / natural.width, size.h / natural.height);
  const dw = natural.width * k;
  const dh = natural.height * k;
  const ox = (size.w - dw) * focus[0];
  const oy = (size.h - dh) * focus[1];

  return (fx: number, fy: number) => {
    const x = ox + fx * dw;
    const y = oy + fy * dh;
    return { x, y, visible: size.w > 0 && x > 20 && x < size.w - 20 && y > 20 && y < size.h - 20 };
  };
}
