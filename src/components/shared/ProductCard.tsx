import { memo, useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { Picture } from '@/components/ui/Picture';
import { specLine } from '@/features/catalog/products';
import { useShopStore } from '@/store/useShopStore';
import { useUiStore } from '@/store/useUiStore';
import { formatEGP } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { Product } from '@/types';

interface ProductCardProps {
  product: Product;
  /** clip-path reveal delay (stagger by column) */
  revealDelay?: number;
  sizes: string;
  className?: string;
}

export const ProductCard = memo(function ProductCard({ product: p, revealDelay = 0, sizes, className }: ProductCardProps) {
  const wished = useShopStore((s) => s.wishlist.includes(p.id));
  const toggleWish = useShopStore((s) => s.toggleWish);
  const addToBag = useShopStore((s) => s.addToBag);
  const openSizeGuide = useUiStore((s) => s.openSizeGuide);
  const [added, setAdded] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const add = () => {
    addToBag(p.id);
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <article className={cn('pc flex min-w-0 flex-col', className)} aria-label={p.name}>
      <div className="clip-reveal relative aspect-[4/5] overflow-hidden rounded bg-beige" style={{ ['--rd' as string]: `${revealDelay}s` }}>
        <Picture image={p.image} alt={p.name} sizes={sizes} className="pc-img absolute inset-0 h-full w-full object-cover" />
        {p.hoverImage && <Picture image={p.hoverImage} alt="" ariaHidden sizes={sizes} className="pc-img pc-img-b absolute inset-0 h-full w-full object-cover" />}
        <button
          type="button"
          className="ib absolute top-2 right-2 !bg-ivory/90 text-ink hover:!bg-ivory"
          aria-pressed={wished}
          aria-label={`${wished ? 'Remove from' : 'Add to'} wishlist: ${p.name}`}
          onClick={() => toggleWish(p.id)}
        >
          <Heart size={20} strokeWidth={1.5} className={cn('transition-[fill,stroke,transform] duration-300', wished && 'scale-110 fill-gd stroke-gd')} />
        </button>
        <button
          type="button"
          onClick={add}
          aria-live="polite"
          className="pc-qa absolute right-3 bottom-3 left-3 min-h-[46px] border-0 bg-black/92 text-xs font-medium tracking-[.16em] text-gl uppercase"
        >
          {added ? 'Added to bag' : 'Add to bag'}
        </button>
      </div>
      <h3 className="mt-3.5 text-center text-[23px] leading-[1.2]">{p.name}</h3>
      <p className="mt-1.5 text-center text-[11px] tracking-[.12em] text-muted uppercase">{specLine(p)}</p>
      <p className="mt-2 text-center text-[15px] font-semibold text-gd">{formatEGP(p.price)}</p>
      {p.size && (
        <button
          type="button"
          onClick={() => openSizeGuide(p.size)}
          className="mx-auto mt-2 block border-0 border-b border-wheat bg-transparent px-0 pt-0 pb-0.5 text-[10px] font-medium tracking-[.16em] text-muted uppercase hover:text-gd"
        >
          Find your size
        </button>
      )}
    </article>
  );
});
