import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [dts({ include: ['src'], outDir: 'dist' })],
  esbuild: {
    jsx: 'automatic',
  },
  build: {
    lib: {
      entry: 'src/index.tsx',
      formats: ['es'],
      fileName: 'index',
    },
    rollupOptions: {
      external: [/^node:/, 'react', 'ink', 'ink-text-input'],
    },
    minify: false,
    sourcemap: true,
  },
});
