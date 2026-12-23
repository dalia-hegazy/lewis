import { useCallback, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, type Transition } from 'motion/react';
import { X } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useScrollLock } from '@/hooks/useScrollLock';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Eyebrow } from './Eyebrow';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  eyebrow: string;
  title: string;
  children: ReactNode;
  /** Optional row under the title (tabs). */
  header?: ReactNode;
  footer?: ReactNode;
  /** Below 700px, slide up as a bottom sheet instead of from the right. */
  bottomSheetOnMobile?: boolean;
}

const slide: Transition = { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] };

/** Shared modal side panel (size guide, bag, wishlist, account). */
export function Sheet({ open, onClose, eyebrow, title, children, header, footer, bottomSheetOnMobile = true }: SheetProps) {
  const panel = useRef<HTMLElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const mobile = useMediaQuery('(max-width: 700px)') && bottomSheetOnMobile;
  const stableClose = useCallback(() => onClose(), [onClose]);

  useScrollLock(open);
  useFocusTrap(panel, open, stableClose, closeBtn);

  const hidden = mobile ? { y: '100%', x: 0 } : { x: '100%', y: 0 };

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <m.div
            key="overlay"
            className="fixed inset-0 z-[200] bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <m.aside
            key="panel"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={hidden}
            animate={{ x: 0, y: 0 }}
            exit={hidden}
            transition={slide}
            className={
              mobile
                ? 'fixed inset-x-0 bottom-0 z-[201] flex h-[90svh] w-full flex-col rounded-t-2xl bg-ivory text-ink shadow-[-30px_0_60px_rgba(10,9,7,.18)] before:absolute before:top-2.5 before:left-1/2 before:-ml-5 before:h-1 before:w-10 before:rounded before:bg-[#D9CDB6]'
                : 'fixed top-0 right-0 bottom-0 z-[201] flex w-[min(540px,100%)] flex-col bg-ivory text-ink shadow-[-30px_0_60px_rgba(10,9,7,.18)]'
            }
          >
            <div className="flex items-start justify-between px-[22px] pt-7 md:px-[34px] md:pt-[30px]">
              <div>
                <Eyebrow className="!mb-2">{eyebrow}</Eyebrow>
                <h2 id={titleId} className="text-[32px] leading-[1.05] md:text-[38px]">
                  {title}
                </h2>
              </div>
              <button
                ref={closeBtn}
                type="button"
                onClick={onClose}
                aria-label={`Close ${eyebrow.toLowerCase()}`}
                className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full border border-line text-ink transition-colors hover:bg-ink hover:text-ivory"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            {header}
            <div className="flex-1 overflow-y-auto overscroll-contain px-[22px] pt-1 pb-7 md:px-[34px] md:pt-2 md:pb-[34px]">{children}</div>
            {footer}
          </m.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
