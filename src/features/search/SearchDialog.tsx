import { useCallback, useDeferredValue, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import { Search, X } from 'lucide-react';
import { Picture } from '@/components/ui/Picture';
import { arrivals, bestsellers, specLine } from '@/features/catalog/products';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useScrollLock } from '@/hooks/useScrollLock';
import { useSectionNav } from '@/hooks/useSectionNav';
import { useShopStore } from '@/store/useShopStore';
import { useUiStore } from '@/store/useUiStore';
import { formatEGP } from '@/utils/format';

const catalog = [...bestsellers, ...arrivals];
const SUGGESTIONS = ['Rings', 'Earrings', 'Diamond', '21K', 'Pearl', 'Bangle'];
const normalise = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const haystack = new Map(catalog.map((p) => [p.id, normalise(`${p.name} ${p.karat} ${p.tone ?? ''} ${p.category} ${p.category.replace(/s$/, '')}`)]));

export default function SearchDialog() {
  const open = useUiStore((s) => s.panel === 'search');
  const close = useUiStore((s) => s.close);
  const addToBag = useShopStore((s) => s.addToBag);
  const go = useSectionNav();
  const [q, setQ] = useState('');
  const deferred = useDeferredValue(q);
  const panel = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const stableClose = useCallback(() => close(), [close]);
  useScrollLock(open);
  useFocusTrap(panel, open, stableClose, inputRef);

  const results = useMemo(() => {
    const terms = normalise(deferred).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    // Match at word starts so "ring" finds rings, not earrings.
    const res = terms.map((t) => new RegExp(`(^|\\s)${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    return catalog.filter((p) => res.every((re) => re.test(haystack.get(p.id) ?? '')));
  }, [deferred]);

  const view = (section: 'bestsellers' | 'arrivals') => {
    close();
    window.setTimeout(() => go(section), 300);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <m.div key="search" className="fixed inset-0 z-[200] flex items-start justify-center bg-black/50 px-4 pt-[10vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <m.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[76vh] w-full max-w-[680px] flex-col overflow-hidden rounded-md bg-ivory shadow-[0_30px_80px_rgba(10,9,7,.35)]"
          >
            <h2 id={titleId} className="sr-only">
              Search the collection
            </h2>
            <div className="flex items-center gap-3 border-b border-line px-5">
              <Search size={20} strokeWidth={1.5} className="shrink-0 text-gd" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search rings, 21K, diamonds…"
                aria-label="Search pieces"
                className="min-w-0 flex-1 border-0 bg-transparent py-5 font-serif text-2xl text-ink outline-none placeholder:text-[#9a9083]"
              />
              <button type="button" onClick={close} aria-label="Close search" className="grid h-10 w-10 place-items-center rounded-full border border-line hover:bg-ink hover:text-ivory">
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pb-5">
              {!deferred.trim() ? (
                <div className="pt-5">
                  <p className="mb-3 text-[11px] tracking-[.2em] text-muted uppercase">Try</p>
                  <div className="flex flex-wrap gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} type="button" onClick={() => setQ(s)} className="rounded-full border border-line bg-white px-4 py-2 font-serif text-lg hover:border-black hover:bg-black hover:text-gl">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : results.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted" role="status">
                  No pieces match “{deferred}”. Ask us on WhatsApp — we may have it in store.
                </p>
              ) : (
                <ul aria-live="polite">
                  <li className="pt-4 pb-1 text-[11px] tracking-[.2em] text-muted uppercase">
                    {results.length} {results.length === 1 ? 'piece' : 'pieces'}
                  </li>
                  {results.map((p) => (
                    <li key={p.id} className="flex items-center gap-4 border-b border-line py-3">
                      <div className="h-16 w-14 shrink-0 overflow-hidden rounded bg-beige">
                        <Picture image={p.image} alt="" ariaHidden sizes="56px" className="h-full w-full object-cover" />
                      </div>
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => view(p.section === 'arrivals' ? 'arrivals' : 'bestsellers')}>
                        <span className="block font-serif text-xl leading-tight">{p.name}</span>
                        <span className="block text-[11px] tracking-[.12em] text-muted uppercase">
                          {specLine(p)} · <span className="font-semibold text-gd normal-case">{formatEGP(p.price)}</span>
                        </span>
                      </button>
                      <button type="button" className="sg-btn !px-3.5 !py-2 !text-[11px]" onClick={() => addToBag(p.id)}>
                        Add
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
