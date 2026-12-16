'use client'

import { Camera } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { readFrame, readImage } from '@/lib/reader'
import { FileButton } from './FileButton'

const FRAME_MS = 150
const isWebLink = (text: string) => /^https?:\/\/\S+$/i.test(text)

function Scanner({ onText, onError }: { onText(text: string): void; onError(): void }) {
  const video = useRef<HTMLVideoElement>(null)
  const found = useEffectEvent(onText)
  const failed = useEffectEvent(onError)

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let running = true

    const look = async () => {
      const element = video.current
      if (element?.videoWidth) {
        const text = await readFrame(element).catch(() => null)
        if (!running) return
        if (text !== null) {
          found(text)
          return
        }
      }
      timer = setTimeout(look, FRAME_MS)
    }

    const start = async () => {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      if (!running || !video.current) {
        for (const track of stream.getTracks()) track.stop()
        return
      }
      video.current.srcObject = stream
      await video.current.play()
      void look()
    }
    start().catch(() => {
      if (running) failed()
    })

    return () => {
      running = false
      clearTimeout(timer)
      for (const track of stream?.getTracks() ?? []) track.stop()
    }
  }, [])

  return (
    <video
      ref={video}
      muted
      playsInline
      aria-label="Kamerakép"
      className="aspect-square w-full rounded-lg bg-ink object-cover"
    />
  )
}

export function ScanPanel({ onUse }: { onUse(text: string): void }) {
  const [camera, setCamera] = useState(false)
  const [text, setText] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const read = async (file: Blob) => {
    setText(null)
    setMessage('')
    const found = await readImage(file).catch(() => null)
    if (found === null) setMessage('Nem találtunk QR-kódot a képen.')
    else setText(found)
  }
  const readPasted = useEffectEvent((event: ClipboardEvent) => {
    const image = [...(event.clipboardData?.files ?? [])].find((file) =>
      file.type.startsWith('image/'),
    )
    if (!image) return
    event.preventDefault()
    void read(image)
  })

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => readPasted(event)
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [])

  return (
    <>
      <h2 className="heading mb-0">Meglévő QR-kód beolvasása</h2>
      {camera && (
        <Scanner
          onText={(found) => {
            setCamera(false)
            setText(found)
          }}
          onError={() => {
            setCamera(false)
            setMessage('A kamera nem érhető el.')
          }}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="button"
          onClick={() => {
            setText(null)
            setMessage('')
            setCamera(!camera)
          }}
        >
          <Camera aria-hidden="true" />
          {camera ? 'Kamera leállítása' : 'Kamera'}
        </button>
        <FileButton accept="image/*" onFile={read}>
          Kép kiválasztása
        </FileButton>
      </div>
      <p role="status" className="empty:hidden">
        {message}
      </p>
      {text !== null && (
        <div className="grid gap-3">
          <label htmlFor="beolvasott" className="font-semibold">
            Tartalma
          </label>
          <textarea id="beolvasott" className="field" rows={4} readOnly value={text} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="button button-main" onClick={() => onUse(text)}>
              Új QR-kód ebből
            </button>
            <button
              type="button"
              className="button"
              onClick={() => navigator.clipboard.writeText(text)}
            >
              Másolás
            </button>
            {isWebLink(text) && (
              <a className="button" href={text} target="_blank" rel="noreferrer">
                Megnyitás
              </a>
            )}
          </div>
        </div>
      )}
    </>
  )
}
