import { useCallback, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { m } from 'motion/react';
import { images } from '@/assets/images.gen';
import { Picture } from '@/components/ui/Picture';
import { SectionLink } from '@/components/shared/SectionLink';
import { useIsDesktop, usePrefersReducedMotion } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';
import { pad2 } from '@/utils/format';
import { at } from '@/utils/math';
import { HERO_DWELL_MS, HERO_FADE_MS, heroSlides } from './slides';
import { useAutoAdvance } from './useAutoAdvance';

const EASE = [0.2, 0.8, 0.2, 1] as const;
const rise = (delay: number) => ({ initial: { y: '110%' }, animate: { y: 0 }, transition: { duration: 1.2, ease: EASE, delay } });
const fade = (delay: number) => ({ initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 1, delay } });

export function HeroShowcase() {
  const first = at(heroSlides, 0);
  preload(images[first.image].src, { as: 'image', imageSrcSet: images[first.image].avif, imageSizes: '100vw', fetchPriority: 'high' });

  const [cur, setCur] = useState(0);
  const busy = useRef(false);
  const [changed, setChanged] = useState(false);
  const desktop = useIsDesktop();
  const reduced = usePrefersReducedMotion();

  const go = useCallback(
    (n: number) => {
      if (busy.current || n === cur) return;
      busy.current = true;
      setChanged(true);
      setCur(n);
      window.setTimeout(() => (busy.current = false), HERO_FADE_MS);
    },
    [cur],
  );

  useAutoAdvance(cur, changed ? HERO_DWELL_MS + HERO_FADE_MS : HERO_DWELL_MS, () => go((cur + 1) % heroSlides.length), !reduced);

  const slide = at(heroSlides, cur);

  return (
    <section
      id="hero"
      aria-roledescription="carousel"
      aria-label="Featured collections"
      className="relative h-svh min-h-[600px] overflow-hidden bg-black text-ivory lg:min-h-[680px]"
    >
      {heroSlides.map((s, i) => (
        <div
          key={s.image}
          aria-hidden={i !== cur}
          className={cn('absolute inset-0 transition-opacity duration-[1400ms] ease-in-out', i === cur ? 'opacity-100' : 'opacity-0')}
        >
          <Picture
            image={s.image}
            alt={s.alt}
            sizes="100vw"
            priority={i === 0}
            className={cn('h-full w-full object-cover transition-transform duration-[7000ms] ease-[cubic-bezier(.2,.6,.3,1)]', i === cur ? 'scale-100' : 'scale-[1.12]')}
            style={{ objectPosition: desktop ? s.focus[0] : s.focus[1] }}
          />
        </div>
      ))}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(90deg,rgba(10,9,7,.74),rgba(10,9,7,.22)_55%,rgba(10,9,7,0)),linear-gradient(to_top,rgba(10,9,7,.6),transparent_42%)]"
      />

      <div className="absolute bottom-0 left-0 z-[3] max-w-[860px] px-6 pb-[120px] lg:px-[max(32px,calc((100%-1200px)/2))] lg:pb-[clamp(48px,9vh,96px)]">
        <m.p {...fade(1.3)} className="eyebrow !mb-6 !text-champagne max-lg:!text-[10px] max-lg:!tracking-[.16em]">
          Lewis Jewelry · New Cairo
        </m.p>
        <h1 className="mb-7 text-[48px] leading-none font-medium tracking-[-.01em] text-pearl lg:text-[clamp(48px,6.6vw,96px)]">
          <span className="block overflow-hidden pb-[.06em]">
            <m.span className="block" {...rise(1.3)}>
              Your Style,
            </m.span>
          </span>
          <span className="block overflow-hidden pb-[.06em]">
            <m.span className="block" {...rise(1.45)}>
              Our{' '}
              <span className="inline-block overflow-hidden pb-[.08em] align-bottom">
                <m.span
                  key={slide.word}
                  className="gold-word"
                  initial={!changed ? false : { y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1, ease: EASE }}
                  aria-live="polite"
                >
                  {slide.word}
                </m.span>
              </span>
            </m.span>
          </span>
        </h1>
        <m.p {...fade(1.7)} className="mb-11 hidden max-w-[440px] text-lg leading-[1.7] text-[#F3EADF] lg:block">
          Gold and diamonds, weighed and priced in the open.
        </m.p>
        <m.div {...fade(1.9)} className="flex flex-wrap gap-3.5">
          <SectionLink to="categories" className="btn btn-gold">
            Shop now
          </SectionLink>
          <SectionLink to="calculator" className="btn btn-light">
            What can I buy?
          </SectionLink>
        </m.div>
      </div>

      <m.nav
        {...fade(2)}
        aria-label="Collections in the hero"
        className="absolute right-6 bottom-[30px] left-6 z-[3] flex flex-row justify-start gap-[18px] lg:right-[max(32px,calc((100%-1200px)/2))] lg:bottom-[clamp(48px,9vh,96px)] lg:left-auto lg:flex-col lg:items-end lg:gap-1.5 lg:before:pointer-events-none lg:before:absolute lg:before:-right-[60px] lg:before:-bottom-20 lg:before:-z-10 lg:before:h-80 lg:before:w-[520px] lg:before:bg-[radial-gradient(closest-side,rgba(10,9,7,.6),transparent)]"
      >
        {heroSlides.map((s, i) => {
          const on = i === cur;
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-current={on}
              aria-label={`${pad2(i + 1)} ${s.title}`}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 border-0 bg-transparent py-1.5 text-right text-pearl [text-shadow:0_1px_14px_rgba(0,0,0,.75)] transition-opacity duration-500 lg:gap-3.5 lg:py-2',
                on ? 'opacity-100' : 'opacity-50 hover:opacity-75',
              )}
            >
              <i className={cn('block h-px transition-[width] duration-[800ms] ease-[cubic-bezier(.2,.8,.2,1)]', on ? 'w-10 bg-champagne lg:w-14' : 'w-[18px] bg-current')} />
              <span className="text-[11px] font-medium tracking-[.16em]">{pad2(i + 1)}</span>
              <b className={cn('hidden font-serif text-[22px] leading-none font-normal tracking-[.01em] lg:block', on && 'text-champagne italic')}>{s.title}</b>
            </button>
          );
        })}
      </m.nav>
    </section>
  );
}
