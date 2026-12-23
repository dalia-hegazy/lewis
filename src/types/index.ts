export interface ImageAsset {
  width: number;
  height: number;
  /** comma-separated srcset strings */
  avif: string;
  webp: string;
  /** largest JPEG/PNG fallback */
  src: string;
  /** tiny blurred placeholder (data URI) */
  lqip: string;
}

export type Karat = '24K' | '21K' | '18K' | '14K';
export type SizeKind = 'ring' | 'bangle';
export type Category = 'rings' | 'necklaces' | 'earrings' | 'bracelets' | 'sets';
export type CatalogSection = 'bestsellers' | 'arrivals' | 'look';

export interface Product {
  id: string;
  name: string;
  karat: Karat;
  /** Metal tone shown on the spec line when not yellow gold. */
  tone?: 'rose' | 'white';
  grams: number;
  /** Price in EGP, gold + making charge (+ stones where present). Sample data. */
  price: number;
  category: Category;
  section: CatalogSection;
  image: import('@/assets/images.gen').ImageKey;
  hoverImage?: import('@/assets/images.gen').ImageKey;
  /** Shows the "Find your size" link. */
  size?: SizeKind;
}

export interface GoldQuote {
  id: '24K' | '21K' | '18K' | '14K' | 'pound';
  label: string;
  purity: string;
  unit: 'gram' | 'coin';
  price: number;
  change: number;
  featured?: boolean;
}

export interface GoldPriceSnapshot {
  quotes: GoldQuote[];
  updatedAt: number;
  isSample: boolean;
}

export interface BagLine {
  productId: string;
  qty: number;
}
