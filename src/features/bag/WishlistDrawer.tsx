import { AnimatePresence, m } from 'motion/react';
import { Sheet } from '@/components/ui/Sheet';
import { useSectionNav } from '@/hooks/useSectionNav';
import { productById } from '@/features/catalog/products';
import { useShopStore } from '@/store/useShopStore';
import { useUiStore } from '@/store/useUiStore';
import { EmptyState, LineItem } from './LineItem';

export default function WishlistDrawer() {
  const open = useUiStore((s) => s.panel === 'wishlist');
  const close = useUiStore((s) => s.close);
  const openPanel = useUiStore((s) => s.open);
  const ids = useShopStore((s) => s.wishlist);
  const toggleWish = useShopStore((s) => s.toggleWish);
  const addToBag = useShopStore((s) => s.addToBag);
  const go = useSectionNav();
  const items = ids.flatMap((id) => {
    const p = productById.get(id);
    return p ? [p] : [];
  });

  return (
    <Sheet open={open} onClose={close} eyebrow="Wishlist" title={items.length ? `Saved · ${items.length}` : 'Saved pieces'} bottomSheetOnMobile={false}>
      {items.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          body="Tap the heart on any piece to keep it here for later."
          action={
            <button type="button" className="btn" onClick={() => { close(); window.setTimeout(() => go('arrivals'), 350); }}>
              See new arrivals
            </button>
          }
        />
      ) : (
        <ul>
          <AnimatePresence initial={false}>
            {items.map((p) => (
              <m.li key={p.id} layout exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.3 }}>
                <LineItem product={p}>
                  <button
                    type="button"
                    className="sg-btn !px-4 !py-2.5"
                    onClick={() => {
                      addToBag(p.id);
                      toggleWish(p.id);
                      if (ids.length === 1) openPanel('bag');
                    }}
                  >
                    Move to bag
                  </button>
                  <button type="button" className="text-xs tracking-[.12em] text-muted uppercase hover:text-ink" onClick={() => toggleWish(p.id)}>
                    Remove
                  </button>
                </LineItem>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Sheet>
  );
}
