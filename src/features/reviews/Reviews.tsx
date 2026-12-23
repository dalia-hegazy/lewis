import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/Eyebrow';
import { reviews } from '@/config/site';

export function Reviews() {
  return (
    <Reveal id="reviews" className="sec" aria-labelledby="rv-title">
      <div className="wrap">
        <SectionHeading eyebrow="Reviews" title="What Our Customers Say" center className="mb-14" id="rv-title" />
        <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-3 lg:gap-[30px]">
          {reviews.map((r, i) => (
            <figure
              key={r.name}
              style={{ ['--rd' as string]: `${i * 0.12}s` }}
              className="rise-reveal m-0 flex min-w-0 flex-col gap-5 rounded border border-line bg-cream px-6 py-7 hover:border-ochre hover:shadow-[0_18px_40px_rgba(23,19,15,.08)] lg:px-8 lg:py-9"
            >
              <div className="flex gap-1 text-[17px] tracking-[2px] text-taupe" role="img" aria-label="5 out of 5 stars">
                ★★★★★
              </div>
              <blockquote className="m-0 font-serif text-[22px] leading-[1.4] font-normal text-ink lg:text-[25px]">{r.quote}</blockquote>
              <figcaption className="mt-auto border-t border-[#EFE4D6] pt-5 text-sm text-muted">
                <b className="font-semibold text-ink">{r.name}</b> · Verified buyer
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </Reveal>
  );
}
