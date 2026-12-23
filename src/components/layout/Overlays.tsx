import { lazy, Suspense, useState } from 'react';
import { useUiStore, type Panel } from '@/store/useUiStore';

/** Each overlay is its own chunk, fetched the first time it's opened, then kept mounted for exit animations. */
const panels = {
  sizeGuide: lazy(() => import('@/features/size-guide/SizeGuide')),
  bag: lazy(() => import('@/features/bag/BagDrawer')),
  wishlist: lazy(() => import('@/features/bag/WishlistDrawer')),
  account: lazy(() => import('@/features/account/AccountDrawer')),
  search: lazy(() => import('@/features/search/SearchDialog')),
} satisfies Record<Exclude<Panel, null>, unknown>;

type Key = keyof typeof panels;

export function Overlays() {
  const panel = useUiStore((s) => s.panel);
  const [loaded, setLoaded] = useState<Key[]>([]);

  // Derived-state update during render (React-recommended over an effect).
  if (panel && !loaded.includes(panel)) setLoaded([...loaded, panel]);

  return (
    <Suspense fallback={null}>
      {loaded.map((k) => {
        const C = panels[k];
        return <C key={k} />;
      })}
    </Suspense>
  );
}
