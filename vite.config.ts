import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false
  },
  server: {
    port: 3000,
    // En desenvolvemento, reenvía /api ao backend (docker compose expón a API no 8001)
    proxy: {
      '/api': process.env.VITE_API_PROXY || 'http://localhost:8001',
    },
  }
});
