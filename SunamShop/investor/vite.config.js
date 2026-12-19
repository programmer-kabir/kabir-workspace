import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxyTarget =
  process.env.VITE_API_PROXY_TARGET ?? 'http://localhost/sunamshop-erp/server/public';

export default defineConfig({
  base: '/',
  plugins: [react()],
  server: {
    port: 8081,
    strictPort: true,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
  },
});
