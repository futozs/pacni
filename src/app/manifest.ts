import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pacni QR-kód-készítő',
    short_name: 'Pacni',
    description: 'Ingyenes QR-kód-készítő követés nélkül.',
    lang: 'hu',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#17245c',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
