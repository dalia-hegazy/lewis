import { useEffect } from 'react';
import { Link } from 'react-router';
import { Picture } from '@/components/ui/Picture';

export default function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page not found — LEWIS Jewelry';
  }, []);
  return (
    <div className="relative grid min-h-svh place-items-center overflow-hidden bg-black px-6 text-center text-ivory">
      <Picture image="champagne-evening" alt="" ariaHidden sizes="100vw" className="absolute inset-0 h-full w-full object-cover opacity-40" />
      <div className="relative z-[1]">
        <p className="eyebrow !text-champagne">Error 404</p>
        <h1 className="text-[clamp(48px,7vw,96px)] leading-none">
          This piece has <span className="gold-word">moved.</span>
        </h1>
        <p className="mx-auto mt-6 mb-10 max-w-[420px] text-[#F3EADF]">The page you were looking for isn’t here. Let’s get you back to the collection.</p>
        <Link to="/" className="btn btn-gold">
          Back to Lewis
        </Link>
      </div>
    </div>
  );
}
