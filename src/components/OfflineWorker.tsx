'use client'

import { useEffect } from 'react'

export function OfflineWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Offline use is optional: private windows and some browsers refuse service workers.
      })
    }
  }, [])
  return null
}
