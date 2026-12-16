import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { OfflineWorker } from '@/components/OfflineWorker'
import { SITE } from '@/core/site'
import './globals.css'

const title = 'Ingyenes QR-kód-készítő, követés nélkül | Pacni'
const description =
  'Készíts ingyen QR-kódot linkből, Wi-Fiből, névjegyből vagy bármiből. Logó, színek, SVG, PDF és tömeggyártás, regisztráció és követés nélkül.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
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
