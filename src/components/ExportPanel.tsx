'use client'

import { Check, Copy, Download, Printer, Share2 } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import type { Barcode } from '@/core/barcode'
import type { Scene } from '@/core/render/scene'
import { fileName } from '@/core/source'
import { copyImage, download, exportCode, FORMATS, type Format, sizeUnit } from '@/lib/export'
import type { Verdict } from '@/lib/useReading'
import { Choice } from './Choice'
import { defaultSizeInput, SizeChoice, toSize } from './SizeChoice'

const noop = () => () => {}

function useCanShare() {
  return useSyncExternalStore(
    noop,
    () =>
      window.matchMedia('(pointer: coarse)').matches &&
      (navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }) ?? false),
    () => false,
  )
}

function Reading({
  verdict,
  adjusted,
  onFix,
}: {
  verdict: Verdict
  adjusted: boolean
  onFix(): void
}) {
  switch (verdict) {
    case 'checking':
      return null
    case 'bad':
      return (
        <>
          <span className="font-semibold text-pen">Ez a stílus nem olvasható.</span>
          <button type="button" className="button" onClick={onFix}>
            Javítás
          </button>
        </>
      )
    case 'dense':
      return 'Sok adat van benne, legalább 10 cm-esre nyomtasd.'
    case 'unknown':
      return 'Próbáld ki a telefonoddal, mielőtt kinyomtatod.'
    case 'good':
      return adjusted ? (
        'Sötétebb színnel, hogy beolvasható legyen.'
      ) : (
        <>
          <Check aria-hidden="true" />
          <span>Beolvasható</span>
        </>
      )
  }
}

export function ExportPanel({
  scene,
  barcode,
  name,
  verdict,
  adjusted,
  onFix,
  onExported,
}: {
  scene: Scene | null
  barcode: Barcode | null
  name: string
  verdict: Verdict
  adjusted: boolean
  onFix(): void
  onExported(): void
}) {
  const [format, setFormat] = useState<Format>('png')
  const [size, setSize] = useState(defaultSizeInput)
  const [result, setResult] = useState<{ scene: Scene | null; text: string } | null>(null)
  const message = result?.scene === scene ? result?.text : null
  const canShare = useCanShare()

  // The last result stays on screen during the next check, so the text does not flicker.
  const [steady, setSteady] = useState({ verdict, adjusted })
  if (verdict !== 'checking' && (steady.verdict !== verdict || steady.adjusted !== adjusted)) {
    setSteady({ verdict, adjusted })
  }
  const blocked = !scene || steady.verdict === 'bad'

  const run = async (task: (scene: Scene) => Promise<string>) => {
    if (!scene) return
    try {
      const text = await task(scene)
      setResult({ scene, text })
      onExported()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setResult({ scene, text: 'Nem sikerült, próbáld a Letöltés gombbal.' })
    }
  }

  return (
    <div className="grid w-full gap-3">
      <div className="flex gap-3">
        <Choice
          label="Formátum"
          value={format}
          options={FORMATS.map((id) => ({ value: id, label: id.toUpperCase() }))}
          onChange={(value) => setFormat(value)}
        />
        <SizeChoice unit={sizeUnit(format)} barcode={barcode} value={size} onChange={setSize} />
      </div>
      <button
        type="button"
        className="button button-main button-large"
        disabled={blocked}
        onClick={() =>
          run(async (current) => {
            download(
              await exportCode(current, format, toSize(size, barcode)),
              fileName(name, format),
            )
            return 'Letöltve.'
          })
        }
      >
        <Download aria-hidden="true" />
        Letöltés
      </button>
      <div className="flex gap-2 *:flex-1">
        <button
          type="button"
          className="button"
          disabled={blocked}
          onClick={() =>
            run(async (current) => {
              await copyImage(current)
              return 'Kimásolva.'
            })
          }
        >
          <Copy aria-hidden="true" />
          Másolás
        </button>
        <button
          type="button"
          className="button"
          disabled={blocked}
          onClick={() => {
            window.print()
            onExported()
          }}
        >
          <Printer aria-hidden="true" />
          Nyomtatás
        </button>
        {canShare && (
          <button
            type="button"
            className="button"
            disabled={blocked}
            onClick={() =>
              run(async (current) => {
                const file = new File([await exportCode(current, 'png')], fileName(name, 'png'), {
                  type: 'image/png',
                })
                await navigator.share({ files: [file] })
                return 'Megosztva.'
              })
            }
          >
            <Share2 aria-hidden="true" />
            Megosztás
          </button>
        )}
      </div>
      <div
        role="status"
        className="flex h-12 items-center justify-center gap-1.5 text-balance text-center leading-tight"
      >
        {message ?? (scene && <Reading {...steady} onFix={onFix} />)}
      </div>
    </div>
  )
}
