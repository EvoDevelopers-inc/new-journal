import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Четыре независимые IIFE-сборки: MAIN-world хук, content script (Svelte в Shadow DOM), popup и service worker для opencode.
const entries = {
  hook: 'src/hook/main-world.ts',
  content: 'src/content/index.ts',
  popup: 'src/popup/popup.ts',
  background: 'src/background/index.ts',
} as const;
type Target = keyof typeof entries;
const target = (process.env.TARGET ?? 'content') as Target;

export default defineConfig({
  plugins: target === 'hook' || target === 'background' ? [] : [tailwindcss(), svelte()],
  resolve: { alias: { $lib: resolve('src/lib') } },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome120',
    minify: true,
    cssCodeSplit: false,
    lib: {
      entry: resolve(entries[target]),
      name: `bj_${target}`,
      formats: ['iife'],
      fileName: () => `${target}.js`,
      cssFileName: target,
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
