import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/Eyebrow';
import { Picture } from '@/components/ui/Picture';
import { SectionLink } from '@/components/shared/SectionLink';
import { categoryChips, categoryTiles } from '@/features/catalog/products';
import { useUiStore } from '@/store/useUiStore';

export function Categories() {
  const openSizeGuide = useUiStore((s) => s.openSizeGuide);
  return (
    <Reveal id="categories" className="sec" aria-labelledby="cat-title">
      <div className="wrap">
        <SectionHeading eyebrow="Shop by category" title="Explore our collections" center className="mb-[52px]" id="cat-title" />
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-7">
          {categoryTiles.map((c, i) => (
            <SectionLink key={c.label} to="bestsellers" className="group block">
              <div
                className="clip-reveal aspect-[3/4] overflow-hidden rounded-[999px_999px_4px_4px] border border-line bg-beige"
                style={{ ['--rd' as string]: `${(i % 4) * 0.1}s` }}
              >
                <Picture
                  image={c.image}
                  alt={c.label}
                  sizes="(min-width:1296px) 306px, (min-width:1024px) 23vw, 46vw"
                  className="zoom-reveal h-full w-full object-cover group-hover:scale-[1.06]"
                  style={{ objectPosition: c.focus }}
                />
              </div>
              <div className="flex items-baseline justify-between border-b border-line pt-[18px] pb-3.5">
                <h3 className="text-[30px]">{c.label}</h3>
                <span className="text-[11px] font-medium tracking-[.2em] text-gd uppercase">Explore</span>
              </div>
            </SectionLink>
          ))}
        </div>
        <div className="mt-9 flex flex-wrap justify-center gap-2.5">
          {categoryChips.map((c) => (
            <SectionLink
              key={c}
              to="bestsellers"
              className="rounded-full border border-line bg-white px-[22px] py-[11px] font-serif text-xl font-medium transition-colors duration-300 hover:border-black hover:bg-black hover:text-gl"
            >
              {c}
            </SectionLink>
          ))}
        </div>
        <p className="mt-[34px] text-center text-sm text-muted">
          Not sure of your size?
          <button type="button" className="sg-link ml-2.5" onClick={() => openSizeGuide('ring')}>
            Find it in a minute
          </button>
        </p>
      </div>
    </Reveal>
  );
}
