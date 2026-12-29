import { defineConfig } from 'vite';

const WEATHER_PROXY = {
  '/wx-open-meteo': {
    target: 'https://api.open-meteo.com',
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/wx-open-meteo/, ''),
  },
  '/wx-wttr': {
    target: 'https://wttr.in',
    changeOrigin: true,
    rewrite: (p) => p.replace(/^\/wx-wttr/, ''),
  },
};

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: WEATHER_PROXY,
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    proxy: WEATHER_PROXY,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/maplibre-gl')) return 'vendor-maplibre';
          if (id.includes('node_modules/world-atlas') || id.includes('node_modules/topojson-client')) {
            return 'vendor-geo';
          }
          return undefined;
        },
      },
    },
  },
});
