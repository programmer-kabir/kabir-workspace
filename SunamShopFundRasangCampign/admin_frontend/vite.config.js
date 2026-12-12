import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const LIVE_API_TARGET = 'https://api.sunamshop.com';

function createLiveProxy() {
  return {
    target: LIVE_API_TARGET,
    changeOrigin: true,
    secure: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => {
        proxyReq.setHeader('origin', 'https://admin.sunamshop.com');
      });
      proxy.on('proxyRes', (proxyRes) => {
        const setCookie = proxyRes.headers['set-cookie'];
        if (Array.isArray(setCookie)) {
          proxyRes.headers['set-cookie'] = setCookie.map((cookie) =>
            cookie
              .replace(/;\s*domain=[^;]+/gi, '')
              .replace(/;\s*secure\b/gi, '')
              .replace(/;\s*samesite=none/gi, '; SameSite=Lax')
          );
        }
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/admin/' : '/',
  plugins: [react()],
  server: {
    port: 8080,
    strictPort: true,
    proxy: {
      '/api': createLiveProxy(),
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
  },
}));
