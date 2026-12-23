import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Injects a high-priority preload for the first hero slide (hashed AVIF srcset)
 * so the LCP image starts downloading with the HTML, not after JS runs.
 */
function preloadHero(name: string): Plugin {
  return {
    name: 'lewis:preload-hero',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const re = new RegExp(`assets/${name}-(\\d+)-[\\w-]+\\.avif$`);
        const files = Object.keys(ctx.bundle ?? {})
          .map((f) => ({ f, w: Number(re.exec(f)?.[1]) }))
          .filter((x) => x.w)
          .sort((a, b) => a.w - b.w);
        if (!files.length) return [];
        return [
          {
            tag: 'link',
            injectTo: 'head-prepend',
            attrs: { rel: 'preload', as: 'image', type: 'image/avif', fetchpriority: 'high', imagesizes: '100vw', imagesrcset: files.map((x) => `/${x.f} ${x.w}w`).join(', ') },
          },
        ];
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadHero('diamond-evening')],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    assetsInlineLimit: 2048,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/ },
            { name: 'gsap', test: /node_modules[\\/](gsap|@gsap)[\\/]/ },
            { name: 'forms', test: /node_modules[\\/](react-hook-form|@hookform|zod)[\\/]/ },
          ],
        },
      },
    },
  },
});
