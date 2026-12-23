import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Reveal } from '@/components/ui/Reveal';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { Picture } from '@/components/ui/Picture';
import { SectionLink } from '@/components/shared/SectionLink';
import { arrivals, bestsellers } from '@/features/catalog/products';
import { useGoldPrices } from '@/features/gold-prices/useGoldPrices';
import { cn } from '@/utils/cn';
import { at, clamp } from '@/utils/math';
import { formatNumber } from '@/utils/format';
import type { Karat } from '@/types';
import { BAR_FULL_GRAMS, BUDGET_MAX, BUDGET_MIN, CALC_KARATS, QUICK_BUDGETS, gramsFor, piecesInRange } from './calc';

const catalog = [...bestsellers, ...arrivals];
const Label = ({ children, htmlFor, className }: { children: string; htmlFor?: string; className?: string }) => {
  const cls = cn('mt-10 mb-3 block text-[11px] font-medium tracking-[.2em] text-muted uppercase', className);
  return htmlFor ? <label htmlFor={htmlFor} className={cls}>{children}</label> : <p className={cls}>{children}</p>;
};

export function GoldCalculator() {
  const [budgetText, setBudgetText] = useState('25000');
  const [karat, setKarat] = useState<Karat>('21K');
  const karatRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const prices = useGoldPrices((s) => Object.fromEntries(s.quotes.map((q) => [q.id, q.price])) as Record<string, number>).data ?? {};

  const budget = Math.max(0, parseFloat(budgetText) || 0);
  const ppg = prices[karat] ?? 0;
  const grams = gramsFor(budget, ppg);
  const fits = useMemo(() => piecesInRange(catalog, karat, grams), [karat, grams]);
  const slider = clamp(budget, BUDGET_MIN, BUDGET_MAX);
  const fill = ((slider - BUDGET_MIN) / (BUDGET_MAX - BUDGET_MIN)) * 100;

  const onKaratKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + CALC_KARATS.length) % CALC_KARATS.length;
    setKarat(at(CALC_KARATS, n).karat);
    karatRefs.current[n]?.focus();
  };

  return (
    <Reveal
      id="calculator"
      aria-labelledby="calc-title"
      className="relative mt-[var(--sec)] overflow-hidden bg-[linear-gradient(115deg,#F3ECDD_0%,#EADFC8_55%,#E4D4B4_100%)] px-[var(--pad)] py-[clamp(64px,8vw,110px)] after:pointer-events-none after:absolute after:-top-[18vw] after:-right-[12vw] after:h-[46vw] after:w-[46vw] after:rounded-full after:bg-[radial-gradient(circle,rgba(255,255,255,.55),rgba(255,255,255,0)_65%)]"
    >
      <div className="wrap relative z-[1] grid grid-cols-1 items-start gap-[clamp(40px,7vw,110px)] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div>
          <Eyebrow>Gold for your money</Eyebrow>
          <h2 className="h2" id="calc-title">
            What can your money
            <br />
            buy in <em className="text-bronze italic">gold?</em>
          </h2>

          <Label htmlFor="budget">Your budget</Label>
          <div className="flex items-baseline gap-3.5 border-b border-[#BFA978] pb-2">
            <span className="text-[13px] tracking-[.16em] text-muted">EGP</span>
            <input
              id="budget"
              type="number"
              inputMode="numeric"
              min={0}
              step={500}
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
              aria-label="Your budget in EGP"
              className="lnum min-w-0 flex-1 border-0 bg-transparent p-0 font-serif text-[clamp(44px,5vw,64px)] leading-none font-medium text-ink outline-none"
            />
          </div>
          <input
            type="range"
            className="gc-rng"
            min={BUDGET_MIN}
            max={BUDGET_MAX}
            step={1000}
            value={slider}
            onChange={(e) => setBudgetText(e.target.value)}
            aria-label="Budget slider"
            style={{ ['--f' as string]: `${fill}%` }}
          />
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Quick budgets">
            {QUICK_BUDGETS.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={budget === v}
                onClick={() => setBudgetText(String(v))}
                className={cn(
                  'rounded-full border px-4 py-2 text-xs font-medium tracking-[.1em] transition-colors duration-250',
                  budget === v ? 'border-ink bg-ink text-ivory' : 'border-straw bg-ivory/50 text-ink hover:border-bronze',
                )}
              >
                {v / 1000}K
              </button>
            ))}
          </div>

          <Label className="!mt-[34px]">Karat</Label>
          <div className="grid grid-cols-3 overflow-hidden rounded border border-straw" role="radiogroup" aria-label="Karat">
            {CALC_KARATS.map((k, i) => {
              const on = karat === k.karat;
              return (
                <button
                  key={k.karat}
                  ref={(el) => {
                    karatRefs.current[i] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => setKarat(k.karat)}
                  onKeyDown={(e) => onKaratKey(e, i)}
                  className={cn(
                    'border-0 border-l border-straw px-2 py-3.5 font-serif text-2xl leading-none font-medium text-ink transition-colors duration-300 first:border-l-0',
                    on ? 'bg-ivory shadow-[inset_0_-2px_0_#9C7A2E]' : 'bg-ivory/45',
                  )}
                >
                  {k.karat}
                  <small className="mt-1.5 block font-sans text-[10px] font-medium tracking-[.14em] text-muted uppercase">{k.note}</small>
                </button>
              );
            })}
          </div>
        </div>

        <div
          aria-live="polite"
          className="rounded-md border border-white/70 bg-ivory/72 px-[18px] py-6 shadow-[0_30px_60px_-30px_rgba(80,55,15,.25)] backdrop-blur-[8px] lg:p-[clamp(28px,4vw,48px)]"
        >
          <Label className="!mt-2">You get</Label>
          <p className="flex items-baseline gap-2.5 leading-[.9]">
            <strong className="tnum font-serif text-[76px] leading-[.9] font-medium tracking-[-.02em] text-ink lg:text-[clamp(84px,10vw,140px)]">{grams.toFixed(2)}</strong>
            <span className="font-serif text-[40px] font-medium text-bronze italic">g</span>
          </p>
          <p className="mt-3.5 text-sm text-muted">
            of <b className="font-semibold text-ink">{karat}</b> gold · EGP <b className="font-semibold text-ink">{formatNumber(ppg)}</b> per gram
          </p>
          <div className="mt-[22px] h-1 overflow-hidden rounded bg-line">
            <i
              className="block h-full rounded bg-[linear-gradient(90deg,#B8902F,#E2C987)] transition-[width] duration-[600ms] ease-[cubic-bezier(.2,.8,.2,1)]"
              style={{ width: `${Math.min(100, (grams / BAR_FULL_GRAMS) * 100)}%` }}
            />
          </div>

          <Label className="!mt-[34px]">Pieces in your range</Label>
          <div className="grid grid-cols-3 gap-2 lg:gap-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {fits.length ? (
                fits.map((p) => (
                  <m.div key={p.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.4 }}>
                    <SectionLink to={p.section === 'arrivals' ? 'arrivals' : 'bestsellers'} className="group block text-inherit">
                      <div className="aspect-square overflow-hidden rounded bg-[#EFE6D4]">
                        <Picture image={p.image} alt={p.name} sizes="(min-width:1024px) 160px, 30vw" className="h-full w-full object-cover transition-transform duration-[600ms] group-hover:scale-105" />
                      </div>
                      <b className="mt-2.5 block font-serif text-[15px] leading-[1.2] font-medium lg:text-[17px]">{p.name}</b>
                      <span className="text-xs text-muted">
                        {p.karat} · {p.grams} g
                      </span>
                    </SectionLink>
                  </m.div>
                ))
              ) : (
                <m.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col-span-full py-[18px] text-sm leading-[1.6] text-muted">
                  Add a little more to reach our lightest {karat} pieces, or ask us on WhatsApp about gold coins and small charms.
                </m.p>
              )}
            </AnimatePresence>
          </div>
          <p className="mt-6 text-xs text-muted">Sample prices, gold value only. Making charge is shown on every piece.</p>
        </div>
      </div>
    </Reveal>
  );
}
