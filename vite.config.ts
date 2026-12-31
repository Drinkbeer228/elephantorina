import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? "/elephantorina/" : "/",
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      manifest: false,
      injectRegister: false,
      workbox: {
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        ignoreURLParametersMatching: [/^v$/, /^utm_/, /^fbclid$/],
        globPatterns: [
          "**/*.{html,js,css,woff2,webmanifest}",
          "favicon.svg",
          "logo-icon.svg",
          "logo.svg",
          "apple-touch-icon.png",
          "icon-192.png",
          "icon-512.png",
          "icon-maskable-512.png",
          "changelog.json",
          "content/**/*.{json,md}",
          "img/nav/*.png",
          "img/savanna/savanna_ground_tile_1798113000521.jpg",
          "img/savanna/savanna_corridor_day_1798117127414.jpg",
          "img/savanna/savanna_horizon_vivid_day_1798115416352.jpg",
          "img/savanna/savanna_world_flanks_day_1798115415299.jpg",
          "img/jungle/*.webp",
          "img/jungle/jungle_world_flanks_day_1798450883435.jpg",
        ],
        navigateFallback: "index.html",
        navigateFallbackDenylist: [
          /^\/(?:elephantorina\/)?(?:content|img|assets|audio)\//,
          /\.(?:json|md|png|jpe?g|webp|svg|ico|woff2|js|css|webmanifest|m4a|mp3|ogg|wav)$/i,
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              request.destination === "image" ||
              /\/img\/.+\.(?:png|jpe?g|webp|svg|gif|avif)$/i.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "elephantorina-media-v1",
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ request, url }) =>
              request.destination === "audio" ||
              /\/audio\/.+\.(?:m4a|mp3|ogg|wav)$/i.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "elephantorina-audio-v1",
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url }) =>
              /\/content\/.+\.(?:json|md)$/i.test(url.pathname),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "elephantorina-content-runtime-v1",
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 30,
                purgeOnQuotaError: true,
              },
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    allowedHosts: true,
    hmr: false,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      external: [/\.test\.(ts|tsx)$/],
      output: {
        manualChunks: {
          vendor: ["react", "react-dom"],
        },
      },
    },
  },
});

