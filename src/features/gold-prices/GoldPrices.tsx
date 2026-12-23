import { useState } from 'react';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/Eyebrow';
import { SectionLink } from '@/components/shared/SectionLink';
import { cn } from '@/utils/cn';
import { formatClock, formatNumber } from '@/utils/format';
import type { GoldQuote } from '@/types';
import { useGoldPrices } from './useGoldPrices';

function QuoteCell({ q, index, flash }: { q: GoldQuote; index: number; flash: boolean }) {
  const hot = !!q.featured;
  const down = q.change < 0;
  return (
    <div
      style={{ ['--rd' as string]: `${index * 0.08}s`, ['--ry' as string]: '24px' }}
      className={cn(
        'rise-reveal relative border-line px-[18px] pt-6 pb-6 lg:border-l lg:px-7 lg:pt-[34px] lg:pb-[30px] lg:first:border-l-0',
        hot ? 'bg-ink text-pearl max-lg:order-first max-lg:col-span-full' : 'bg-ivory hover:bg-cream lg:bg-transparent',
      )}
    >
      {hot && <span className="absolute top-4 right-4 bg-wheat px-[9px] py-[5px] text-[10px] tracking-[.18em] text-ink uppercase">Most bought</span>}
      <div
        className={cn(
          'lnum font-serif text-[clamp(42px,3.8vw,58px)] leading-none font-medium tracking-[.01em] [-webkit-background-clip:text] [background-clip:text] text-transparent',
          hot ? 'bg-[linear-gradient(100deg,#C2A46E,#F1E2BE_50%,#C2A46E)]' : 'bg-[linear-gradient(100deg,#7A5A12,#B8902F_45%,#D8C29A_60%,#9C7A2E)]',
        )}
      >
        {q.label}
      </div>
      <p className={cn('mt-2 text-[11px] tracking-[.16em] uppercase', hot ? 'text-sand' : 'text-muted')}>{q.purity}</p>
      <p className="tnum mt-[26px] text-[21px] leading-none font-medium tracking-[-.01em] lg:text-2xl">
        <small className={cn('mb-1.5 block text-[11px] font-medium tracking-[.16em]', hot ? 'text-sand' : 'text-muted')}>
          {q.unit === 'coin' ? 'Per coin' : 'Per gram'}
        </small>
        <b className={cn('mr-1.5 text-[13px] font-normal tracking-[.08em]', hot ? 'text-sand' : 'text-muted')}>EGP</b>
        <span key={q.price} className={cn('inline-block', flash && (down ? 'gp-flash-dn' : 'gp-flash-up'))}>
          {formatNumber(q.price)}
        </span>
      </p>
      <p className={cn('tnum mt-3.5 text-xs tracking-[.04em]', down ? 'text-down' : hot ? 'text-[#A9C9A1]' : 'text-up')}>
        <span aria-hidden="true">{down ? '▼' : '▲'}</span> {Math.abs(q.change)}{' '}
        <span className={cn('tracking-[.02em]', hot ? 'text-sand' : 'text-muted')}>since last minute</span>
      </p>
    </div>
  );
}

export function GoldPrices() {
  const { data, isError } = useGoldPrices();
  const quotes = data?.quotes ?? [];
  // Flash price changes only after the first real snapshot (not on initial render).
  const [firstAt, setFirstAt] = useState(0);
  if (!firstAt && data?.updatedAt) setFirstAt(data.updatedAt);
  const flash = !!firstAt && !!data && data.updatedAt !== firstAt;

  return (
    <Reveal id="prices" className="sec" aria-labelledby="prices-title">
      <div className="wrap">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-6 lg:mb-11">
          <SectionHeading eyebrow="Live gold price" title="Gold prices right now" id="prices-title" />
          <p className="flex items-center gap-2.5 text-xs tracking-[.14em] text-muted uppercase" aria-live="polite">
            <i className="h-2 w-2 animate-gp-dot rounded-full bg-tan shadow-[0_0_0_0_rgba(194,164,110,.6)]" aria-hidden="true" />
            {isError ? 'Price feed unavailable · showing last prices' : 'Live'} · updated{' '}
            <b className="tnum font-semibold text-ink">{data?.updatedAt ? formatClock(data.updatedAt) : '--:--'}</b> · refreshes every minute
            {data?.isSample !== false && ' · sample prices'}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-5 lg:gap-0 lg:border-x-0 lg:bg-transparent">
          {quotes.map((q, i) => (
            <QuoteCell key={q.id} q={q} index={i} flash={flash} />
          ))}
        </div>
        <div className="mt-[26px] flex flex-wrap items-center justify-between gap-5 text-[13px] text-muted">
          <span>Prices are for gold value only. Making charge is shown on every piece.</span>
          <SectionLink to="calculator" className="border-b border-tan pb-1 text-xs tracking-[.16em] text-ink uppercase">
            See what your budget buys →
          </SectionLink>
        </div>
      </div>
    </Reveal>
  );
}
