import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png', 'offline.html'],
      manifest: {
        name: "Weed's MMR",
        short_name: "Weed's MMR",
        description: 'DUPR pickleball session organizer',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#059669',
        background_color: '#ecfdf5',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        navigateFallback: '/index.html',
        // Never touch IndexedDB on update; only static assets are cached/replaced.
        cleanupOutdatedCaches: true
      }
    })
  ],
  test: { environment: 'node' }
});
