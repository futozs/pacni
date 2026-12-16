'use client'

import { useState, useSyncExternalStore } from 'react'
import type { Scene } from '@/core/render/scene'
import { fileName } from '@/core/source'
import {
  copyImage,
  DEFAULT_SIZE,
  download,
  exportCode,
  FORMATS,
  type Format,
  SIZES,
} from '@/lib/export'
import type { Verdict } from '@/lib/useReading'
import { Icon } from './Icon'
import { Warning } from './Notes'

const FORMAT_LABELS: Record<Format, string> = {
  png: 'PNG kép',
  svg: 'SVG, nyomdának',
  pdf: 'PDF, nyomtatáshoz',
  jpg: 'JPG kép',
  webp: 'WebP kép',
}

const VERDICTS: Record<Exclude<Verdict, 'bad'>, string> = {
  checking: 'Kipróbáljuk…',
  good: 'Kipróbáltuk, be lehet olvasni.',
  dense: 'Működik, de sok adat van benne. Nagyban nyomtasd ki, legalább 10 centisre.',
  unknown: 'Nem tudtuk kipróbálni. Olvasd be a telefonoddal, mielőtt kinyomtatod.',
}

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

export function ExportPanel({
  scene,
  name,
  verdict,
  adjusted,
  onFix,
  onExported,
}: {
  scene: Scene | null
  name: string
  verdict: Verdict
  adjusted: boolean
  onFix(): void
  onExported(): void
}) {
  const [size, setSize] = useState<number>(DEFAULT_SIZE)
  const [result, setResult] = useState<{ scene: Scene | null; text: string } | null>(null)
  const message = result?.scene === scene ? result?.text : null
  const canShare = useCanShare()
  const blocked = !scene || verdict === 'bad'

  const run = async (task: () => Promise<string>) => {
    try {
      const text = await task()
      setResult({ scene, text })
      onExported()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setResult({ scene, text: 'Ez most nem sikerült. Próbáld meg a Letöltés gombbal.' })
    }
  }

  const save = (format: Format) => {
    if (!scene) return
    return run(async () => {
      download(await exportCode(scene, format, size), fileName(name, format))
      return 'Letöltve. A Letöltések mappában találod.'
    })
  }

  return (
    <div className="grid justify-items-center gap-4">
      <div role="status" className="grid min-h-7 justify-items-center gap-1 text-center">
        {scene && verdict !== 'bad' && (
          <p className="flex items-center gap-2 text-balance font-semibold">
            {verdict === 'good' && <Icon name="check" />}
            {VERDICTS[verdict]}
          </p>
        )}
        {adjusted && verdict === 'good' && (
          <p className="text-balance">A színt sötétebbre vettük, hogy a telefon is lássa.</p>
        )}
        {message && <p>{message}</p>}
      </div>
      {scene && verdict === 'bad' ? (
        <Warning>
          <p>Ezt így nem minden telefon olvasná be, ezért nem engedjük letölteni.</p>
          <button type="button" className="button" onClick={onFix}>
            Javítsd meg
          </button>
        </Warning>
      ) : (
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className="button button-main"
            disabled={blocked}
            onClick={() => save('png')}
          >
            <Icon name="download" />
            Letöltés
          </button>
          <button
            type="button"
            className="button"
            disabled={blocked}
            onClick={() =>
              scene &&
              run(async () => {
                await copyImage(scene)
                return 'Kimásolva. Illeszd be, ahová szeretnéd.'
              })
            }
          >
            <Icon name="copy" />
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
            <Icon name="print" />
            Nyomtatás
          </button>
          {canShare && (
            <button
              type="button"
              className="button"
              disabled={blocked}
              onClick={() =>
                scene &&
                run(async () => {
                  const type = 'image/png'
                  const file = new File([await exportCode(scene, 'png')], fileName(name, 'png'), {
                    type,
                  })
                  await navigator.share({ files: [file] })
                  return 'Megosztva.'
                })
              }
            >
              <Icon name="share" />
              Megosztás
            </button>
          )}
        </div>
      )}
      {!blocked && (
        <details className="w-full max-w-xl text-center">
          <summary className="button button-quiet inline-flex">Más formátum vagy méret</summary>
          <div className="grid gap-4 pt-3 text-left">
            <div className="grid gap-1.5">
              <label htmlFor="meret" className="font-semibold">
                A kép mérete
              </label>
              <select
                id="meret"
                className="field"
                value={size}
                onChange={(event) => setSize(Number(event.target.value))}
              >
                {SIZES.map((pixels) => (
                  <option key={pixels} value={pixels}>
                    {pixels === 512 && 'Kicsi, '}
                    {pixels === 1024 && 'Közepes, '}
                    {pixels === 2048 && 'Nagy, '}
                    {pixels === 4096 && 'Óriási, '}
                    {pixels} képpont
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((format) => (
                <button key={format} type="button" className="button" onClick={() => save(format)}>
                  {FORMAT_LABELS[format]}
                </button>
              ))}
            </div>
          </div>
        </details>
      )}
    </div>
  )
}
