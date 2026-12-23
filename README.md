# LEWIS Jewelry — storefront

React 19 + TypeScript (strict) + Vite 8 + Tailwind CSS 4, built from the `Lewis-Home-Mix-v14.html` design.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build → dist/
npm run preview    # serve dist/
npm run lint       # ESLint (typescript-eslint strict-type-checked + react-hooks)
npm run typecheck
npm run assets     # re-generate optimised images from assets-src/
```

## Stack

| Concern | Library | Where |
| --- | --- | --- |
| UI | React 19.3, TypeScript 6.0 (strict) | — |
| Styling | Tailwind CSS 4 (`@theme` tokens) | `src/styles/index.css` |
| Entrance / UI motion | Motion (`LazyMotion` + `m`, features loaded async) | hero, drawers, menus, reveals |
| Scroll storytelling | GSAP ScrollTrigger (dynamic import, desktop only) | `features/catalog/NewArrivalsRail.tsx` |
| Routing | React Router 8 (data router, lazy routes) | `src/routes/router.tsx` |
| Client state | Zustand (bag, wishlist, profile persisted) | `src/store/` |
| Server state | TanStack Query (gold prices, 60 s refetch) | `features/gold-prices/` |
| Forms | React Hook Form + Zod | newsletter, account |
| Icons | Lucide React (+ 3 brand marks Lucide doesn't ship) | — |

> TypeScript is pinned to `~6.0`: typescript-eslint 8.x supports `<6.1`, so TS 7 would break linting.

## Structure

```
src/
  assets/            images.gen.ts (generated manifest) + img/ (AVIF/WebP/JPEG)
  components/ui/     Picture, Reveal, Sheet, Badge, Eyebrow, BrandIcons
  components/layout/ Header, Logo, Footer, Overlays (lazy panels)
  components/shared/ ProductCard, SectionLink
  features/          hero, gold-prices, categories, shop-the-look, catalog,
                     calculator, reviews, stores, size-guide, bag, account,
                     search, newsletter, help
  hooks/ layouts/ pages/ routes/ services/ store/ types/ utils/ config/ lib/
```

## Images

Source files live in `assets-src/` (your uploads, renamed by subject). `npm run assets` writes responsive
AVIF/WebP/JPEG sets, blur placeholders and favicons. **To swap a photo, drop a replacement with the same
file name into `assets-src/` and run `npm run assets`.** Full-bleed images (hero, shop-the-look) are
upscaled with Lanczos because the supplied files are ≤ 600 px wide; higher-resolution originals will
look much sharper.

⚠️ `model-set`, `model-portrait`, `bangle-stack`, `chain-trio`, `fine-bangles`, `pearl-cuffs` and
`knot-studs` are Shutterstock previews (they carry the ID bar). License them and replace with the
licensed files before going live.

## Live gold prices

Set `VITE_GOLD_API_URL` to an endpoint returning `{ quotes: GoldQuote[], updatedAt: number }`
(validated with Zod, see `src/services/goldPrices.ts`). Without it, a labelled sample feed drifts every minute.

## Content to supply

- US store addresses/phones (`src/config/site.ts`, shown as `[ADDRESS]` / `[PHONE]` as in the design).
- Delivery, returns, privacy and terms specifics — marked `[like this]` in `src/features/help/content.tsx`.
- Product prices are sample figures (`src/features/catalog/products.ts`).
- Newsletter and account data are stored on-device only; wire `subscribe()` in
  `features/newsletter/NewsletterForm.tsx` to your mailing provider.
