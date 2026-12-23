import { useRef, type KeyboardEvent } from 'react';
import { Sheet } from '@/components/ui/Sheet';
import { waLink } from '@/config/site';
import { useSectionNav } from '@/hooks/useSectionNav';
import { useUiStore } from '@/store/useUiStore';
import type { SizeKind } from '@/types';
import { cn } from '@/utils/cn';
import { at } from '@/utils/math';
import { BanglePane } from './BanglePane';
import { RingPane } from './RingPane';

const TABS: { id: SizeKind; label: string }[] = [
  { id: 'ring', label: 'Ring' },
  { id: 'bangle', label: 'Bangle' },
];

export default function SizeGuide() {
  const open = useUiStore((s) => s.panel === 'sizeGuide');
  const tab = useUiStore((s) => s.sizeTab);
  const setTab = useUiStore((s) => s.setSizeTab);
  const close = useUiStore((s) => s.close);
  const go = useSectionNav();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
    setTab(at(TABS, n).id);
    tabRefs.current[n]?.focus();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      eyebrow="Size guide"
      title="Find your size"
      header={
        <div className="flex gap-7 border-b border-line px-[22px] pt-[18px] md:px-[34px] md:pt-[22px]" role="tablist" aria-label="Jewellery type">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`sg-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`sg-pane-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                '-mb-px border-0 border-b bg-transparent px-0 pt-0 pb-3.5 text-xs font-medium tracking-[.2em] uppercase transition-colors',
                tab === t.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      }
    >
      <div role="tabpanel" id={`sg-pane-${tab}`} aria-labelledby={`sg-tab-${tab}`}>
        {tab === 'ring' ? <RingPane /> : <BanglePane />}
      </div>
      <div className="mt-[30px] rounded bg-beige p-6">
        <h3 className="text-[26px]">Still not sure?</h3>
        <p className="mt-2 mb-[18px] text-sm leading-[1.7] text-muted">
          Message us and we&rsquo;ll help, or visit a Lewis store for a free fitting. Your first resize is on us.
        </p>
        <div className="flex flex-wrap items-center gap-3.5">
          <a className="sg-btn" href={waLink('Hi Lewis, I need help finding my size.')} target="_blank" rel="noopener">
            Chat on WhatsApp
          </a>
          <button
            type="button"
            className="sg-btn sg-btn-ghost"
            onClick={() => {
              close();
              window.setTimeout(() => go('visit'), 350);
            }}
          >
            Visit a store
          </button>
        </div>
      </div>
    </Sheet>
  );
}
