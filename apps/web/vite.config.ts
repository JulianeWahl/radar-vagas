import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../..', 'PORTA_');
  const api = `http://127.0.0.1:${env.PORTA_API ?? '3333'}`;
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: Number(env.PORTA_SITE ?? '5173'),
      strictPort: true,
      proxy: { '/api': api, '/saude': api },
    },
  };
});
