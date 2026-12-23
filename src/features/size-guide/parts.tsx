import type { ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';

export function Result({ label, value, sub, show = true }: { label: string; value: string; sub: string; show?: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.3 }}
          className="mt-4 flex items-baseline justify-between gap-3 rounded bg-ink px-[18px] py-4 text-pearl"
          aria-live="polite"
        >
          <div>
            <small className="text-[11px] tracking-[.18em] text-sand uppercase">{label}</small>
            <br />
            <strong className="lnum font-serif text-[30px] leading-none font-medium text-[#E9D7AE]">{value}</strong>
          </div>
          <span className="text-[13px] text-sand">{sub}</span>
        </m.div>
      )}
    </AnimatePresence>
  );
}

export function MmField({ id, label, value, onChange, min, max, step, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; min: number; max: number; step: number; placeholder: string }) {
  return (
    <>
      <label htmlFor={id} className="sg-step !m-0 block">
        <b>{label}</b>
      </label>
      <div className="mt-1.5 flex items-center border border-line bg-white">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent px-4 py-3.5 text-lg font-medium text-ink outline-none"
        />
        <span className="px-4 text-xs tracking-[.14em] text-muted">MM</span>
      </div>
    </>
  );
}

export function Steps({ items }: { items: { icon: ReactNode; text: string }[] }) {
  return (
    <div className="mb-[18px] flex gap-2.5">
      {items.map((s) => (
        <div key={s.text} className="flex-1 rounded border border-line bg-white px-2.5 py-3.5 text-center text-xs leading-normal text-muted">
          <svg viewBox="0 0 60 46" className="mx-auto mb-2 block h-[46px]" aria-hidden="true">
            {s.icon}
          </svg>
          {s.text}
        </div>
      ))}
    </div>
  );
}

export const RulerIcon = () => (
  <>
    <rect x="4" y="16" width="52" height="14" fill="none" stroke="#17130F" strokeWidth="2" />
    <path d="M12 16v6M20 16v4M28 16v6M36 16v4M44 16v6" stroke="#9C7A2E" strokeWidth="2" />
  </>
);
