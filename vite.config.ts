import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
    // Numéro de version de l'app Android (construction GitHub, voir .github/workflows/android.yml)
    __APP_VERSION__: JSON.stringify(process.env.VERSION_CODE ?? '0'),
  },
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'badge-96.png'],
      workbox: { importScripts: ['push-sw.js'] },
      manifest: {
        name: 'Multi — Habitudes',
        short_name: 'Multi',
        description: 'Tracker d\'habitudes',
        theme_color: '#161513',
        background_color: '#161513',
        display: 'standalone',
        start_url: './',
        // Appui long sur l'icône : ajoute un pas à l'habitude choisie comme raccourci
        shortcuts: [
          { name: 'Ajout rapide', short_name: 'Ajout rapide', url: './?quick=1', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
  ],
});
