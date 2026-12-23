import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { HeroShowcase } from '@/features/hero/HeroShowcase';
import { GoldPrices } from '@/features/gold-prices/GoldPrices';
import { Categories } from '@/features/categories/Categories';
import { ShopTheLook } from '@/features/shop-the-look/ShopTheLook';
import { Bestsellers } from '@/features/catalog/Bestsellers';
import { NewArrivalsRail } from '@/features/catalog/NewArrivalsRail';
import { GoldCalculator } from '@/features/calculator/GoldCalculator';
import { Reviews } from '@/features/reviews/Reviews';
import { Stores, WhatsAppCta } from '@/features/stores/Stores';

export default function HomePage() {
  const { hash } = useLocation();

  // Arriving from another route with /#section: wait for layout (pin spacers, fonts) then scroll.
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    return () => window.clearTimeout(t);
  }, [hash]);

  useEffect(() => {
    document.title = 'LEWIS Jewelry — Your Style, Our Touch';
  }, []);

  return (
    <>
      <HeroShowcase />
      <GoldPrices />
      <Categories />
      <ShopTheLook />
      <Bestsellers />
      <NewArrivalsRail />
      <GoldCalculator />
      <Reviews />
      <Stores />
      <WhatsAppCta />
    </>
  );
}
