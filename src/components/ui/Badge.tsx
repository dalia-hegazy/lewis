import { AnimatePresence, m } from 'motion/react';

/** Count bubble on header icons; pops in/out with Motion. */
export function Badge({ count, solid }: { count: number; solid: boolean }) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <m.span
          key="badge"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 26 }}
          className={`absolute top-1 right-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-[9px] px-1 text-[10px] font-semibold transition-colors duration-[450ms] ${
            solid ? 'bg-[#49382F] text-pearl' : 'bg-ivory text-ink'
          }`}
          aria-hidden="true"
        >
          <m.span key={count} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            {count}
          </m.span>
        </m.span>
      )}
    </AnimatePresence>
  );
}
