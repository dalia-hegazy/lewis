import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/Eyebrow';
import { stores, waLink } from '@/config/site';
import { useUiStore } from '@/store/useUiStore';

export function Stores() {
  return (
    <Reveal id="visit" className="sec" aria-labelledby="visit-title">
      <div className="wrap">
        <SectionHeading eyebrow="Visit us" title="Our stores" className="mb-10" id="visit-title" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-6">
          {stores.map((s) => (
            <div key={s.city} className="flex flex-col gap-3 rounded border border-line bg-white p-8 text-[15px] leading-[1.7] text-muted">
              <h3 className="text-[28px] text-ink">{s.city}</h3>
              <p>
                {s.lines.map((l) => (
                  <span key={l} className="block">
                    {l}

                  </span>
                ))}
              </p>
              {'phones' in s ? (
                <p>
                  {s.phones.map((ph) => (
                    <a key={ph.href} href={ph.href} className="block font-semibold text-gd">
                      {ph.label}
                    </a>
                  ))}
                </p>
              ) : (
                <p>
                  {s.placeholder.map((l) => (
                    <span key={l} className="block">
                      {l}
                    </span>
                  ))}
                </p>
              )}
              <a href={s.link.href} target="_blank" rel="noopener" className="font-semibold text-gd">
                {s.link.label}
              </a>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

export function WhatsAppCta() {
  const openSizeGuide = useUiStore((s) => s.openSizeGuide);
  return (
    <Reveal aria-labelledby="wa-title" className="mt-[var(--sec)] bg-beige px-[var(--pad)] py-[clamp(64px,8vw,104px)] text-center">
      <p className="eyebrow">Ask us anything</p>
      <h2 className="h2" id="wa-title">
        Found a piece you love?
      </h2>
      <p className="mx-auto mt-[18px] mb-8 max-w-[520px] leading-[1.7] text-muted">
        Message us on WhatsApp for availability, today&rsquo;s price and sizing. Or{' '}
        <button type="button" className="sg-link !m-0 !text-[length:inherit] !tracking-normal !normal-case" onClick={() => openSizeGuide('ring')}>
          find your size yourself
        </button>
        .
      </p>
      <a className="btn btn-solid" href={waLink()} target="_blank" rel="noopener">
        Chat on WhatsApp
      </a>
    </Reveal>
  );
}
