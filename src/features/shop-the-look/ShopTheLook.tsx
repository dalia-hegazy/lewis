import { useCallback, useEffect, useRef, useState } from 'react';
import { m, useInView } from 'motion/react';
import { Picture } from '@/components/ui/Picture';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { SectionLink } from '@/components/shared/SectionLink';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useUiStore } from '@/store/useUiStore';
import { specLine } from '@/features/catalog/products';
import { formatEGP, pad2 } from '@/utils/format';
import { cn } from '@/utils/cn';
import { at } from '@/utils/math';
import { LOOK_CYCLE_MS, LOOK_FOCUS, LOOK_HOLD_MS, LOOK_IMAGE, lookSpots } from './look';
import { useSpotLayout } from './useSpotLayout';

export function ShopTheLook() {
  const section = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(section, { once: true, amount: 0.35 });
  const desktop = useIsDesktop();
  const focus = desktop ? LOOK_FOCUS.desktop : LOOK_FOCUS.mobile;
  const place = useSpotLayout(box, LOOK_IMAGE, focus);
  const openSizeGuide = useUiStore((s) => s.openSizeGuide);

  const [cur, setCur] = useState(-1);
  const [hovering, setHovering] = useState(false);
  const holdUntil = useRef(0);
  const [held, setHeld] = useState(false);

  const positions = lookSpots.map((s) => place(s.x, s.y));

  // first focus shortly after the section is seen
  useEffect(() => {
    if (!seen) return;
    const t = window.setTimeout(() => setCur((c) => (c < 0 ? 0 : c)), 1300);
    return () => window.clearTimeout(t);
  }, [seen]);

  // auto-cycle, skipping hotspots cropped out of view
  const visibleKey = positions.map((p) => (p.visible ? 1 : 0)).join('');
  useEffect(() => {
    if (!seen || hovering) return;
    const id = window.setInterval(() => {
      if (Date.now() < holdUntil.current) return;
      setHeld(false);
      setCur((c) => {
        let n = c;
        for (let i = 0; i < lookSpots.length; i++) {
          n = (n + 1) % lookSpots.length;
          if (visibleKey[n] === '1') return n;
        }
        return c;
      });
    }, LOOK_CYCLE_MS);
    return () => window.clearInterval(id);
  }, [seen, hovering, visibleKey]);

  const hover = useCallback((i: number) => {
    setHovering(true);
    setCur(i);
  }, []);
  const pick = useCallback((i: number) => {
    holdUntil.current = Date.now() + LOOK_HOLD_MS;
    setHeld(true);
    setCur(i);
  }, []);

  const totalGrams = lookSpots.reduce((g, s) => g + s.product.grams, 0);
  const totalPrice = lookSpots.reduce((g, s) => g + s.product.price, 0);
  const karat = lookSpots[0]?.product.karat ?? '18K';

  return (
    <section
      ref={section}
      id="story"
      aria-labelledby="look-title"
      data-in={seen}
      className="group/stl relative mt-[var(--sec)] flex flex-col overflow-hidden bg-[#EFE9DC] lg:block lg:h-[calc(100vh-var(--hdr))] lg:max-h-[980px] lg:min-h-[640px]"
    >
      <div
        ref={box}
        className="relative h-[460px] lg:absolute lg:inset-y-0 lg:right-0 lg:left-[30%] lg:h-auto lg:[mask-image:linear-gradient(90deg,transparent,#000_24%)]"
      >
        <Picture
          image={LOOK_IMAGE.key}
          alt="Model wearing the Evening set: cluster earrings, woven collar, cocktail ring and line bracelet"
          sizes="(min-width:1024px) 70vw, 100vw"
          className="h-full w-full scale-[1.12] object-cover transition-[scale] duration-[1800ms] ease-[cubic-bezier(.2,.7,.2,1)] group-data-[in=true]/stl:scale-100"
          style={{ objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%` }}
        />
        {lookSpots.map((s, i) => {
          const p = at(positions, i);
          if (!p.visible) return null;
          return (
            <m.button
              key={s.product.id}
              type="button"
              className="spot"
              data-on={cur === i}
              style={{ left: p.x, top: p.y }}
              initial={{ opacity: 0, scale: 0.3 }}
              animate={seen ? { opacity: 1, scale: 1 } : {}}
              transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.5 + i * 0.15 }}
              aria-label={`${s.product.name}, ${specLine(s.product)}, ${formatEGP(s.product.price)}`}
              onMouseEnter={() => hover(i)}
              onMouseLeave={() => setHovering(false)}
              onFocus={() => setCur(i)}
              onClick={() => pick(i)}
            >
              <span className="tip" data-side="right" aria-hidden="true">
                <b className="block font-serif text-[22px] leading-[1.15] font-medium">{s.product.name}</b>
                <small className="mt-1.5 block text-[11px] tracking-[.14em] text-muted uppercase">{specLine(s.product)}</small>
                <strong className="mt-2.5 block text-[15px] text-gd">{formatEGP(s.product.price)}</strong>
              </span>
            </m.button>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(239,233,220,.96),rgba(239,233,220,.72)_36%,rgba(239,233,220,0)_60%)] lg:block"
      />

      <div className="pointer-events-none relative z-[3] flex items-center px-6 pt-9 pb-12 lg:absolute lg:inset-0 lg:px-[max(32px,calc((100%-1200px)/2))] lg:py-0">
        <div className="pointer-events-auto max-w-[560px]">
          <Eyebrow>The Evening Collection</Eyebrow>
          <h2 id="look-title" className="text-[clamp(42px,5vw,72px)] leading-[1.04]">
            Made to be worn, <em className="font-normal text-gd">every day.</em>
          </h2>
          <p className="mt-5 max-w-[460px] text-[17px] leading-[1.7] text-muted">Every piece shows its karat, weight and price. Even hers.</p>

          <div className="mt-[30px] mb-7 max-w-[440px] border-t border-ink/16" data-paused={hovering || held}>
            <p className="flex justify-between pt-3.5 pb-1.5 text-[11px] tracking-[.2em] text-gd uppercase">
              Shop the look <span>{pad2(lookSpots.length)} pieces</span>
            </p>
            {lookSpots.map((s, i) => (
              <button
                key={s.product.id}
                type="button"
                data-on={cur === i}
                aria-pressed={cur === i}
                onMouseEnter={() => hover(i)}
                onMouseLeave={() => setHovering(false)}
                onClick={() => pick(i)}
                className={cn(
                  'look-row grid w-full cursor-pointer grid-cols-[34px_1fr_auto] items-baseline border-0 border-b border-ink/10 bg-transparent py-[9px] text-left font-serif text-xl font-medium transition-[color,padding] duration-300',
                  cur === i ? 'pl-2 text-ink' : 'text-muted hover:pl-2 hover:text-ink',
                )}
              >
                <span className="font-sans text-[11px] font-medium tracking-[.1em] text-gd">{pad2(i + 1)}</span>
                {s.product.name}
                <em className="font-sans text-xs font-medium text-muted not-italic">{s.product.grams.toFixed(1)} g</em>
              </button>
            ))}
            <p className="flex items-baseline justify-between pt-3 text-[11px] tracking-[.14em] text-muted uppercase">
              Total · {karat} · {totalGrams.toFixed(1)} g <strong className="text-[15px] tracking-normal text-gd">{formatEGP(totalPrice)}</strong>
            </p>
          </div>

          <SectionLink to="arrivals" className="btn btn-solid">
            Explore the collection
          </SectionLink>
          <button type="button" className="sg-link mt-[18px] inline-block align-middle md:mt-0 md:ml-[26px]" onClick={() => openSizeGuide('ring')}>
            Find your size
          </button>
        </div>
      </div>
    </section>
  );
}
