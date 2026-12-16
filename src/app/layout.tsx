import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { OfflineWorker } from '@/components/OfflineWorker'
import './globals.css'

const title = 'Pacni: ingyenes QR-kód-készítő, követés nélkül'
const description =
  'Írj be egy linket, Wi-Fi jelszót, névjegyet vagy bármit, és töltsd le QR-kódként. Ingyen van, nem jár le, és az adataid nem hagyják el a gépedet.'

export const metadata: Metadata = {
  title,
  description,
  applicationName: 'Pacni',
  openGraph: { title, description, locale: 'hu_HU', type: 'website' },
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
  formatDetection: { telephone: false, email: false, address: false },
}

export const viewport: Viewport = { themeColor: '#17245c' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="hu">
      <body>
        {children}
        <OfflineWorker />
      </body>
    </html>
  )
}
