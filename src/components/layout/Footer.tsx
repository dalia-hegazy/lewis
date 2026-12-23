import { lazy, Suspense } from 'react';
import { Link } from 'react-router';
import { ArrowUp } from 'lucide-react';
import { site, waLink } from '@/config/site';
import { useUiStore } from '@/store/useUiStore';
import { SectionLink } from '@/components/shared/SectionLink';
import { Eyebrow } from '@/components/ui/Eyebrow';
import { Picture } from '@/components/ui/Picture';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from '@/components/ui/BrandIcons';

/** Form + validation (react-hook-form, zod) is its own chunk, off the critical path. */
const NewsletterForm = lazy(() => import('@/features/newsletter/NewsletterForm'));
const NewsletterFallback = () => <div className="mt-7 h-[52px] border-b border-ink" aria-hidden="true" />;

const H = ({ children }: { children: string }) => <p className="mb-[18px] text-[11px] font-medium tracking-[.2em] text-muted uppercase">{children}</p>;

const socials = [
  { label: 'Instagram', href: site.social.instagram, Icon: InstagramIcon },
  { label: 'Facebook', href: site.social.facebook, Icon: FacebookIcon },
  { label: 'WhatsApp', href: waLink(), Icon: WhatsAppIcon },
];

export function Footer() {
  const openSizeGuide = useUiStore((s) => s.openSizeGuide);
  return (
    <footer className="relative mt-[var(--sec)] overflow-hidden bg-[#EEE5D3] text-ink">
      <div className="mx-auto max-w-[1296px] px-[var(--pad)] pt-[clamp(56px,7vw,96px)]">
        <div className="flex flex-wrap items-end justify-between gap-12 border-b border-[#D9CBAE] pb-[clamp(40px,5vw,64px)]">
          <div className="max-w-[620px] flex-[1_1_520px] max-lg:basis-full">
            <Eyebrow>The Lewis list</Eyebrow>
            <h3 className="text-[clamp(30px,3.2vw,44px)] leading-[1.1]">
              New pieces and gold price alerts, <em className="text-bronze">first.</em>
            </h3>
            <Suspense fallback={<NewsletterFallback />}>
              <NewsletterForm />
            </Suspense>
          </div>
          <div>
            <div className="mb-3 flex items-center gap-3">
              <Picture image="logo-emblem" alt="" ariaHidden sizes="96px" className="h-12 w-auto !bg-none" />
              <H>Follow Lewis</H>
            </div>
            <div className="flex gap-2.5">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener"
                  aria-label={label}
                  className="grid h-[46px] w-[46px] place-items-center rounded-full border border-straw transition-colors duration-300 hover:border-ink hover:bg-ink hover:text-ivory"
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-5 gap-y-7 pt-[clamp(40px,5vw,64px)] pb-[clamp(24px,3vw,40px)] lg:grid-cols-4 lg:gap-10">
          <div>
            <H>Shop</H>
            <SectionLink to="categories" className="ft-link">Rings</SectionLink>
            <SectionLink to="categories" className="ft-link">Necklaces</SectionLink>
            <SectionLink to="categories" className="ft-link">Earrings</SectionLink>
            <SectionLink to="categories" className="ft-link">Bracelets &amp; bangles</SectionLink>
            <SectionLink to="arrivals" className="ft-link">New in</SectionLink>
          </div>
          <div>
            <H>Gold</H>
            <SectionLink to="prices" className="ft-link">Today’s gold prices</SectionLink>
            <SectionLink to="calculator" className="ft-link">Gold calculator</SectionLink>
            <SectionLink to="bestsellers" className="ft-link">Gold pounds &amp; coins</SectionLink>
            <SectionLink to="story" className="ft-link">The Evening Collection</SectionLink>
          </div>
          <div>
            <H>Help</H>
            <button type="button" className="ft-link text-left" onClick={() => openSizeGuide('ring')}>Size guide</button>
            <Link to="/help/delivery" className="ft-link">Delivery</Link>
            <Link to="/help/returns" className="ft-link">Returns &amp; exchange</Link>
            <Link to="/help/care" className="ft-link">Jewelry care</Link>
            <Link to="/help/faq" className="ft-link">FAQ</Link>
          </div>
          <div>
            <H>Visit &amp; contact</H>
            <SectionLink to="visit" className="ft-link">Our stores · Egypt &amp; USA</SectionLink>
            <a href={waLink()} target="_blank" rel="noopener" className="ft-link">WhatsApp {site.whatsappDisplay}</a>
            <a href={`mailto:${site.email}`} className="ft-link">{site.email}</a>
          </div>
        </div>
      </div>

      <div className="ft-mark" aria-hidden="true">LEWIS</div>

      <div className="relative z-[1] bg-[#E5D9C1] text-xs text-[#5C5448]">
        <div className="mx-auto flex max-w-[1296px] flex-wrap items-center justify-between gap-5 px-[var(--pad)] py-[18px] max-[560px]:flex-col max-[560px]:items-start max-[560px]:gap-3">
          <span>© {new Date().getFullYear()} Lewis Jewelry. All rights reserved.</span>
          <span className="flex items-center gap-[22px]">
            <Link to="/help/privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/help/terms" className="hover:text-ink">Terms</Link>
            <span className="rounded-full border border-straw px-3 py-1.5 tracking-[.08em]">EGP · English</span>
          </span>
          <SectionLink to="top" className="inline-flex items-center gap-2 font-medium tracking-[.14em] uppercase hover:text-ink">
            Back to top
            <ArrowUp size={14} strokeWidth={1.5} />
          </SectionLink>
        </div>
      </div>
    </footer>
  );
}
