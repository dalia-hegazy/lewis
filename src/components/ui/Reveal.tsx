import { useCallback, useRef, type ComponentPropsWithoutRef, type ElementType, type Ref } from 'react';
import { useInView } from 'motion/react';
import { cn } from '@/utils/cn';

type RevealProps<T extends ElementType> = {
  as?: T;
  amount?: number;
  ref?: Ref<HTMLElement>;
} & Omit<ComponentPropsWithoutRef<T>, 'ref'>;

/**
 * Scroll-entrance wrapper. Motion's `useInView` flips `data-in` once;
 * all choreography (fade-up, clip-path image wipes, staggered children)
 * lives in CSS so it runs on the compositor with zero React re-renders.
 */
export function Reveal<T extends ElementType = 'section'>({ as, amount = 0.05, className, ref, ...rest }: RevealProps<T>) {
  const local = useRef<HTMLElement>(null);
  const inView = useInView(local, { once: true, amount });
  const merged = useCallback(
    (el: HTMLElement | null) => {
      local.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );
  const Tag: ElementType = as ?? 'section';
  return <Tag ref={merged} data-in={inView} className={cn('reveal', className)} {...rest} />;
}
