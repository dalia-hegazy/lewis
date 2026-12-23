import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Plus } from 'lucide-react';

interface Props { title: string; hint: string; defaultOpen?: boolean; children: ReactNode }

export function Accordion({ title, hint, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="border-b border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 border-0 bg-transparent py-[22px] text-left text-ink"
      >
        <div>
          <span className="block font-serif text-[22px] leading-[1.2] font-medium">{title}</span>
          <small className="mt-1 block text-[13px] text-muted">{hint}</small>
        </div>
        <Plus size={20} strokeWidth={1.5} className={`shrink-0 text-gd transition-transform duration-400 ${open ? 'rotate-45' : ''}`} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            id={id}
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-[26px]">{children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
