import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// O Chrome injeta este arquivo na página como script comum, sem import: por isso sai num arquivo só (IIFE).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/preencher.ts'),
      formats: ['iife'],
      name: 'radarPreencherModulo',
      fileName: () => 'preencher.js',
    },
  },
});
