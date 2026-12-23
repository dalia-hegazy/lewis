import { AnimatePresence, m } from 'motion/react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { waLink } from '@/config/site';
import { useSectionNav } from '@/hooks/useSectionNav';
import { productById, specLine } from '@/features/catalog/products';
import { useShopStore } from '@/store/useShopStore';
import { useUiStore } from '@/store/useUiStore';
import { formatEGP } from '@/utils/format';
import { EmptyState, LineItem } from './LineItem';

export default function BagDrawer() {
  const open = useUiStore((s) => s.panel === 'bag');
  const close = useUiStore((s) => s.close);
  const bag = useShopStore((s) => s.bag);
  const profile = useShopStore((s) => s.profile);
  const setQty = useShopStore((s) => s.setQty);
  const remove = useShopStore((s) => s.removeFromBag);
  const go = useSectionNav();

  const lines = bag.flatMap((l) => {
    const p = productById.get(l.productId);
    return p ? [{ ...l, product: p }] : [];
  });
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const message = [
    `Hi Lewis${profile?.name ? `, this is ${profile.name}` : ''}. I'd like to order:`,
    ...lines.map((l) => `• ${l.qty} × ${l.product.name} (${specLine(l.product)}) — ${formatEGP(l.product.price * l.qty)}`),
    `Subtotal: ${formatEGP(subtotal)}`,
    'Please confirm today’s price and availability.',
  ].join('\n');

  return (
    <Sheet
      open={open}
      onClose={close}
      eyebrow="Shopping bag"
      title={count ? `Your bag · ${count}` : 'Your bag'}
      bottomSheetOnMobile={false}
      footer={
        lines.length > 0 && (
          <div className="border-t border-line bg-ivory px-[22px] py-5 md:px-[34px]">
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] tracking-[.2em] text-muted uppercase">Subtotal</span>
              <strong className="lnum font-serif text-[30px] font-medium">{formatEGP(subtotal)}</strong>
            </div>
            <p className="mt-1 mb-4 text-xs text-muted">Sample prices. Final price follows the gold price on the day you order.</p>
            <a className="btn btn-solid w-full" href={waLink(message)} target="_blank" rel="noopener">
              Order on WhatsApp
            </a>
          </div>
        )
      }
    >
      {lines.length === 0 ? (
        <EmptyState
          title="Your bag is empty"
          body="Pieces you add will wait here. Every one shows its karat, weight and price."
          action={
            <button type="button" className="btn" onClick={() => { close(); window.setTimeout(() => go('bestsellers'), 350); }}>
              Shop bestsellers
            </button>
          }
        />
      ) : (
        <ul>
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <m.li key={l.productId} layout exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.3 }}>
                <LineItem product={l.product}>
                  <div className="flex items-center rounded-full border border-line">
                    <button type="button" className="grid h-9 w-9 place-items-center" aria-label={`Decrease quantity of ${l.product.name}`} onClick={() => setQty(l.productId, l.qty - 1)}>
                      <Minus size={14} />
                    </button>
                    <span className="tnum w-6 text-center text-sm" aria-live="polite">
                      {l.qty}
                    </span>
                    <button type="button" className="grid h-9 w-9 place-items-center" aria-label={`Increase quantity of ${l.product.name}`} onClick={() => setQty(l.productId, l.qty + 1)}>
                      <Plus size={14} />
                    </button>
                  </div>
                  <button type="button" className="inline-flex items-center gap-1.5 text-xs tracking-[.12em] text-muted uppercase hover:text-ink" onClick={() => remove(l.productId)}>
                    <Trash2 size={14} strokeWidth={1.5} /> Remove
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
