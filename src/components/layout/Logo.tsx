import { Link } from 'react-router';
import { Picture } from '@/components/ui/Picture';
import { useSectionNav } from '@/hooks/useSectionNav';
import { useMediaQuery } from '@/hooks/useMediaQuery';

/** Emblem (from the brand PDF) + LEWIS wordmark. */
export function Logo({ solid }: { solid: boolean }) {
  const go = useSectionNav();
  // The reference header is wordmark-only on phones; the emblem joins from 561px up.
  const showEmblem = useMediaQuery('(min-width: 561px)');
  return (
    <Link
      to="/"
      aria-label="Lewis Jewelry home"
      onClick={(e) => {
        if (location.pathname === '/') {
          e.preventDefault();
          go('top');
        }
      }}
      className="flex items-center gap-2.5 text-center leading-none lg:gap-3.5"
    >
      {showEmblem && <Picture image="logo-emblem" alt="" ariaHidden sizes="64px" className="h-[34px] w-auto !bg-none lg:h-[50px]" />}
      <span className="flex flex-col items-center">
        <b className="block pl-[.34em] font-serif text-[30px] leading-none font-medium tracking-[.34em]">
          LEWIS
        </b>
        <small
          className={`mt-1.5 block pl-[.42em] text-[9px] tracking-[.42em] uppercase transition-colors duration-[450ms] ${
            solid ? 'text-[#7D6236]' : 'text-champagne'
          }`}
        >
          Fine Jewelry
        </small>
      </span>
    </Link>
  );
}
