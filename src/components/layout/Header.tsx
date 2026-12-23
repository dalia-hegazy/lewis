import { useEffect, useRef } from 'react';
import { AnimatePresence, m, stagger } from 'motion/react';
import { Equal, Heart, Ruler, Search, ShoppingBag, User, X } from 'lucide-react';
import { primaryNav, type SectionId } from '@/config/site';
import { useSectionNav } from '@/hooks/useSectionNav';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { selectBagCount, selectWishCount, useShopStore } from '@/store/useShopStore';
import { useUiStore } from '@/store/useUiStore';
import { Badge } from '@/components/ui/Badge';
import { SectionLink } from '@/components/shared/SectionLink';
import { cn } from '@/utils/cn';
import { Logo } from './Logo';
import { useHeaderSolid } from './useHeaderSolid';

const mobileLinks = [
  ...primaryNav.slice(0, 4),
  { label: 'Gold calculator', to: 'calculator' as const },
  { label: 'Size guide', to: null },
  ...primaryNav.slice(4),
];

export function Header() {
  const desktop = useIsDesktop();
  const scrolledSolid = useHeaderSolid(desktop ? 88 : 76);
  const mobileOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNav = useUiStore((s) => s.setMobileNav);
  const open = useUiStore((s) => s.open);
  const openSizeGuide = useUiStore((s) => s.openSizeGuide);
  const bagCount = useShopStore(selectBagCount);
  const wishCount = useShopStore(selectWishCount);
  const solid = scrolledSolid || mobileOpen;
  const go = useSectionNav();
  // Chrome cancels a smooth scroll started while the menu collapses, so queue it until the exit finishes.
  const pending = useRef<SectionId | 'top' | null>(null);
  const navigateAfterClose = (to: SectionId | 'top') => {
    pending.current = to;
    setMobileNav(false);
  };
  const onMenuExited = () => {
    if (pending.current) go(pending.current);
    pending.current = null;
  };

  useEffect(() => {
    if (desktop) setMobileNav(false);
  }, [desktop, setMobileNav]);

  const ibHover = solid ? 'hover:bg-ink/6' : 'hover:bg-ivory/12';

  return (
    <header
      data-solid={solid}
      style={{ ['--nav-underline' as string]: solid ? '#B99A68' : '#D8C29A' }}
      className={cn(
        'fixed inset-x-0 top-0 z-50 border-b transition-[background-color,color,box-shadow,border-color] duration-[450ms]',
        'before:pointer-events-none before:absolute before:inset-[0_0_-40px] before:-z-10 before:bg-[linear-gradient(rgba(10,9,7,.55),rgba(10,9,7,0))] before:transition-opacity before:duration-[450ms]',
        solid ? 'border-champagne bg-ivory/94 text-ink backdrop-blur-[10px] before:opacity-0' : 'border-transparent bg-transparent text-ivory',
      )}
    >
      <div className="mx-auto grid h-[76px] max-w-[1400px] grid-cols-[1fr_auto_1fr] items-center px-[clamp(12px,3vw,48px)] lg:h-[88px]">
        <div>
          <button
            type="button"
            className={cn('ib lg:!hidden', ibHover)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            aria-controls="mnav"
            onClick={() => setMobileNav(!mobileOpen)}
          >
            {mobileOpen ? <X size={22} strokeWidth={1.5} /> : <Equal size={24} strokeWidth={1.5} />}
          </button>
          <nav aria-label="Primary" className="hidden gap-[18px] text-[11px] font-medium tracking-[.08em] whitespace-nowrap uppercase lg:flex xl:gap-[30px] xl:text-[13px] xl:tracking-[.14em]">
            {primaryNav.map((l) => (
              <SectionLink key={l.to} to={l.to} className="nav-link">
                {l.label}
              </SectionLink>
            ))}
          </nav>
        </div>

        <Logo solid={solid} />

        <div className="flex justify-end gap-0.5">
          <button type="button" className={cn('ib max-[560px]:!hidden', ibHover)} aria-label="Search" onClick={() => open('search')}>
            <Search size={22} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            aria-label="Size guide"
            onClick={() => openSizeGuide('ring')}
            className={cn(
              'ib group',
              ibHover,
              'xl:mr-1.5 xl:w-auto xl:gap-2 xl:rounded-full xl:border xl:pr-3.5 xl:pl-2.5',
              solid ? 'xl:border-line xl:hover:border-taupe xl:hover:bg-taupe/10' : 'xl:border-wheat/35 xl:hover:border-wheat xl:hover:bg-wheat/12',
            )}
          >
            <Ruler size={22} strokeWidth={1.5} />
            <em className="pointer-events-none absolute top-[calc(100%+6px)] left-1/2 -translate-x-1/2 -translate-y-1 rounded-[3px] bg-ivory px-[9px] py-1.5 text-[10px] font-medium tracking-[.16em] whitespace-nowrap text-ink uppercase not-italic opacity-0 transition-[opacity,transform] duration-250 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:opacity-100 lg:hidden xl:static xl:block xl:translate-x-0 xl:translate-y-0 xl:bg-transparent xl:p-0 xl:text-[11px] xl:tracking-[.14em] xl:text-inherit xl:opacity-100">
              Size guide
            </em>
          </button>
          <button type="button" className={cn('ib', ibHover)} aria-label={`Wishlist, ${wishCount} items`} onClick={() => open('wishlist')}>
            <Heart size={22} strokeWidth={1.5} />
            <Badge count={wishCount} solid={solid} />
          </button>
          <button type="button" className={cn('ib max-[560px]:!hidden', ibHover)} aria-label="Account" onClick={() => open('account')}>
            <User size={22} strokeWidth={1.5} />
          </button>
          <button type="button" className={cn('ib', ibHover)} aria-label={`Shopping bag, ${bagCount} items`} onClick={() => open('bag')}>
            <ShoppingBag size={22} strokeWidth={1.5} />
            <Badge count={bagCount} solid={solid} />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false} onExitComplete={onMenuExited}>
        {mobileOpen && (
          <m.nav
            id="mnav"
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden lg:hidden"
          >
            <m.ul
              className="flex flex-col px-6 pt-2 pb-5"
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { delayChildren: stagger(0.04, { startDelay: 0.08 }) } } }}
            >
              {mobileLinks.map((l) => (
                <m.li key={l.label} variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }} className="border-b border-line">
                  {l.to ? (
                    <SectionLink to={l.to} onNavigate={navigateAfterClose} className="block py-3 font-serif text-2xl font-medium">
                      {l.label}
                    </SectionLink>
                  ) : (
                    <button type="button" onClick={() => openSizeGuide('ring')} className="block w-full py-3 text-left font-serif text-2xl font-medium">
                      {l.label}
                    </button>
                  )}
                </m.li>
              ))}
            </m.ul>
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
