import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Task I10: Versioned chunk splitting (Three.js vendor, React/UI vendor, GIS city data) for fast initial load & clean browser caching
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/react') || id.includes('node_modules/zustand') || id.includes('node_modules/lucide-react')) {
            return 'vendor-ui';
          }
          if (id.includes('realCentralGIS') || id.includes('hkRealCityData')) {
            return 'city-gis-data';
          }
        },
      },
    },
  },
});
