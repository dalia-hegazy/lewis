import { useEffect, useRef } from 'react';
import { SectionHeading } from '@/components/ui/Eyebrow';
import { ProductCard } from '@/components/shared/ProductCard';
import { Reveal } from '@/components/ui/Reveal';
import { useIsDesktop, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { pad2 } from '@/utils/format';
import { arrivals } from './products';

/**
 * Desktop: the stage pins under the header and vertical scroll drives the track
 * sideways (GSAP ScrollTrigger, loaded on demand). Mobile: native scroll-snap.
 */
export function NewArrivalsRail() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const desktop = useIsDesktop();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    let cleanup = () => {};

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed || !stage.current || !track.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const total = arrivals.length;
      const hdr = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 88;
      const travel = () => Math.max(0, (track.current?.scrollWidth ?? 0) - document.documentElement.clientWidth);

      const ctx = gsap.context(() => {
        gsap.to(track.current, {
          x: () => -travel(),
          ease: 'none',
          scrollTrigger: {
            trigger: stage.current,
            start: () => `top top+=${hdr()}`,
            end: () => `+=${travel()}`,
            pin: true,
            scrub: reduced ? true : 0.8,
            invalidateOnRefresh: true,
            onUpdate: (st) => {
              if (count.current) count.current.textContent = pad2(Math.min(total, 1 + Math.round(st.progress * (total - 1))));
              if (bar.current) bar.current.style.transform = `scaleX(${st.progress})`;
            },
          },
        });
      }, section);

      void document.fonts.ready.then(() => !disposed && ScrollTrigger.refresh());
      cleanup = () => ctx.revert();
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [desktop, reduced]);

  return (
    <Reveal as="section" amount={0.01} ref={section} id="arrivals" aria-labelledby="new-title" className="mt-[var(--sec)] bg-beige !transform-none !opacity-100">
      <div
        ref={stage}
        className="flex flex-col justify-center overflow-hidden py-14 [--side:var(--pad)] lg:h-[calc(100vh-var(--hdr))] lg:min-h-[580px] lg:py-0 lg:[--cw:clamp(230px,calc((100vh-var(--hdr)-320px)*.8),330px)] lg:[--side:max(var(--pad),calc((100vw-1296px)/2))]"
      >
        <div className="mb-7 flex items-end justify-between px-[var(--side)]">
          <SectionHeading eyebrow="New arrivals" title="Just arrived" id="new-title" />
          <div className="font-serif text-2xl font-medium" aria-hidden={!desktop}>
            <em ref={count} className="text-gd not-italic">
              01
            </em>{' '}
            / {pad2(arrivals.length)}
          </div>
        </div>
        <div
          ref={track}
          className="flex snap-x snap-mandatory scroll-px-[var(--side)] gap-[26px] overflow-x-auto px-[var(--side)] [scrollbar-width:none] will-change-transform lg:w-max lg:snap-none lg:overflow-visible [&::-webkit-scrollbar]:hidden"
          tabIndex={desktop ? -1 : 0}
          aria-label="New arrivals"
        >
          {arrivals.map((p, i) => (
            <ProductCard
              key={p.id}
              product={p}
              revealDelay={Math.min(i, 4) * 0.08}
              sizes="(min-width:1024px) 330px, 250px"
              className="w-[250px] flex-[0_0_250px] snap-start lg:w-[var(--cw)] lg:flex-none"
            />
          ))}
        </div>
        <div className="mx-[var(--side)] mt-7 hidden h-0.5 bg-[#DCCFB4] lg:block" aria-hidden="true">
          <i ref={bar} className="block h-full origin-left bg-[image:var(--gold)]" style={{ transform: 'scaleX(0)' }} />
        </div>
      </div>
    </Reveal>
  );
}
