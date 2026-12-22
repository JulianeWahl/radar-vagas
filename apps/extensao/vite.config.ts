import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Painel, configurações e service worker. O script que preenche a página sai em outro build, num arquivo só.
export default defineConfig({
  root: resolve(import.meta.dirname, 'src'),
  publicDir: resolve(import.meta.dirname, 'public'),
  base: './',
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: {
        painel: resolve(import.meta.dirname, 'src/painel.html'),
        opcoes: resolve(import.meta.dirname, 'src/opcoes.html'),
        fundo: resolve(import.meta.dirname, 'src/fundo.ts'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'partes/[name]-[hash].js',
        assetFileNames: 'recursos/[name]-[hash][extname]',
      },
    },
  },
});
