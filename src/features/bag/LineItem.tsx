import type { ReactNode } from 'react';
import { Picture } from '@/components/ui/Picture';
import { specLine } from '@/features/catalog/products';
import { formatEGP } from '@/utils/format';
import type { Product } from '@/types';

export function LineItem({ product, children }: { product: Product; children: ReactNode }) {
  return (
    <div className="flex gap-4 border-b border-line py-5">
      <div className="h-[104px] w-[84px] shrink-0 overflow-hidden rounded bg-beige">
        <Picture image={product.image} alt={product.name} sizes="84px" className="h-full w-full object-cover" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-serif text-[21px] leading-[1.15] font-medium">{product.name}</p>
        <p className="mt-1 text-[11px] tracking-[.12em] text-muted uppercase">{specLine(product)}</p>
        <p className="mt-1.5 text-sm font-semibold text-gd">{formatEGP(product.price)}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action: ReactNode }) {
  return (
    <div className="py-12 text-center">
      <p className="font-serif text-[28px]">{title}</p>
      <p className="mx-auto mt-2 mb-7 max-w-[320px] text-sm leading-[1.7] text-muted">{body}</p>
      {action}
    </div>
  );
}
