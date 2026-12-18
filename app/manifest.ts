import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Fuel — Calories, Macros & Water',
    short_name: 'Fuel',
    description: 'Daily calories, protein, carbs, fat and water based on your body, activity and weather.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f3f5f8',
    theme_color: '#f3f5f8',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/app-icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
    ],
  }
}
