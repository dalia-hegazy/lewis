import type { CSSProperties } from 'react';
import { images, type ImageKey } from '@/assets/images.gen';

interface PictureProps {
  image: ImageKey;
  alt: string;
  /** `sizes` attribute — describe the rendered width so the browser picks the right file. */
  sizes: string;
  className?: string;
  style?: CSSProperties;
  /** Above-the-fold: eager + high fetch priority. */
  priority?: boolean;
  ariaHidden?: boolean;
}

export function Picture({ image, alt, sizes, className, style, priority = false, ariaHidden }: PictureProps) {
  const img = images[image];
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={img.avif} sizes={sizes} />
      <source type="image/webp" srcSet={img.webp} sizes={sizes} />
      <img
        src={img.src}
        alt={alt}
        width={img.width}
        height={img.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        className={className}
        aria-hidden={ariaHidden}
        style={{ backgroundImage: `url(${img.lqip})`, backgroundSize: 'cover', backgroundPosition: 'center', ...style }}
        draggable={false}
      />
    </picture>
  );
}
