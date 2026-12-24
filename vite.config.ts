import { defineConfig } from 'vite';

// base './' so the build runs from any folder. HMR is off so that several people can edit at once
// without reloading each other's sandbox pages; refresh by hand.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true, hmr: false },
  optimizeDeps: { exclude: ['three'], noDiscovery: true, include: [] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
});
