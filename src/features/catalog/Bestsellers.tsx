import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/Eyebrow';
import { ProductCard } from '@/components/shared/ProductCard';
import { SectionLink } from '@/components/shared/SectionLink';
import { bestsellers } from './products';

/** Stagger matches the reference grid: columns 0/.1/.2/.3s, second row .45s. */
const delayFor = (i: number) => (i >= 4 ? 0.45 : (i % 4) * 0.1);

export function Bestsellers() {
  return (
    <Reveal id="bestsellers" className="sec" aria-labelledby="best-title">
      <div className="wrap">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <SectionHeading eyebrow="Bestsellers" title="Curated for you" id="best-title" />
          <SectionLink to="arrivals" className="btn">
            Shop all
          </SectionLink>
        </div>
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-7">
          {bestsellers.map((p, i) => (
            <ProductCard key={p.id} product={p} revealDelay={delayFor(i)} sizes="(min-width:1296px) 306px, (min-width:1024px) 23vw, 46vw" />
          ))}
        </div>
      </div>
    </Reveal>
  );
}
