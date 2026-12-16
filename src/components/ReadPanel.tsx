'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import { readCode } from '@/lib/reader'
import { FileButton } from './FileButton'

export function ReadPanel({ onRead }: { onRead(text: string): void }) {
  const [message, setMessage] = useState('')

  const read = async (file: Blob) => {
    setMessage('Olvassuk…')
    try {
      const text = await readCode(file)
      if (text === null) {
        setMessage('Nem találtunk QR-kódot a képen. Próbáld egy közelebbi, élesebb képpel.')
      } else {
        setMessage('Megvan, beírtuk a felső mezőbe.')
        onRead(text)
      }
    } catch {
      setMessage('Ezt a képet nem tudtuk megnyitni.')
    }
  }

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    const image = [...(event.clipboardData?.files ?? [])].find((file) =>
      file.type.startsWith('image/'),
    )
    if (!image) return
    event.preventDefault()
    void read(image)
  })

  useEffect(() => {
    const listener = (event: ClipboardEvent) => onPaste(event)
    document.addEventListener('paste', listener)
    return () => document.removeEventListener('paste', listener)
  }, [])

  return (
    <>
      <p>
        Válassz ki egy képet a kódról, vagy illeszd be. Megmutatjuk, mi van benne, és újra is
        csinálhatod követés nélkül.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <FileButton accept="image/*" onFile={read}>
          Kép kiválasztása
        </FileButton>
        <p role="status">{message}</p>
      </div>
    </>
  )
}
