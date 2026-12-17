import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Brauzer /api so'rovlarini Python gateway'ga yuboradi (u esa Node.js'ga uzatadi)
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1100 },
  server: {
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': { target: process.env.GATEWAY_URL ?? 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
});
