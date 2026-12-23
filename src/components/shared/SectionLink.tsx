import type { ComponentPropsWithoutRef, MouseEvent } from 'react';
import type { SectionId } from '@/config/site';
import { useSectionNav } from '@/hooks/useSectionNav';

type Props = {
  to: SectionId | 'top';
  /** Take over navigation (e.g. scroll only after a closing menu finishes animating). */
  onNavigate?: (to: SectionId | 'top') => void;
} & Omit<ComponentPropsWithoutRef<'a'>, 'href'>;

/** Anchor to a home-page section that works from any route (real href, smooth scroll). */
export function SectionLink({ to, onNavigate, onClick, ...rest }: Props) {
  const go = useSectionNav();
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (onNavigate) onNavigate(to);
    else go(to);
  };
  return <a href={to === 'top' ? '/' : `/#${to}`} onClick={handle} {...rest} />;
}
