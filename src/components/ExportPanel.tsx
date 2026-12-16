'use client'

import { Check, Copy, Download, Printer, Share2 } from 'lucide-react'
import { type ReactNode, useState, useSyncExternalStore } from 'react'
import type { Scene } from '@/core/render/scene'
import { fileName } from '@/core/source'
import {
  CENTIMETERS,
  copyImage,
  DEFAULT_SIZE,
  download,
  exportCode,
  FORMATS,
  type Format,
  PIXELS,
  type Size,
  sizeUnit,
} from '@/lib/export'
import type { Verdict } from '@/lib/useReading'
import { Warning } from './Notes'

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

export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { value: T; label: ReactNode }[]
  onChange(value: T): void
}) {
  return (
    <label className="grid flex-1 gap-1 text-left text-sm font-semibold">
      {label}
      <select
        className="field"
        value={value}
        onChange={(event) => {
          const chosen = options.find((option) => String(option.value) === event.target.value)
          if (chosen) onChange(chosen.value)
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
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
  const [format, setFormat] = useState<Format>('png')
  const [size, setSize] = useState<Size>(DEFAULT_SIZE)
  const [result, setResult] = useState<{ scene: Scene | null; text: string } | null>(null)
  const message = result?.scene === scene ? result?.text : null
  const canShare = useCanShare()
  const unit = sizeUnit(format)

  if (scene && verdict === 'bad') {
    return (
      <Warning>
        <p>Ezzel a stílussal nem olvasható.</p>
        <button type="button" className="button" onClick={onFix}>
          Javítás
        </button>
      </Warning>
    )
  }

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
        {unit === 'pixels' && (
          <Choice
            label="Méret"
            value={size.pixels}
            options={PIXELS.map((value) => ({ value, label: `${value} px` }))}
            onChange={(pixels) => setSize({ ...size, pixels })}
          />
        )}
        {unit === 'centimeters' && (
          <Choice
            label="Méret"
            value={size.centimeters}
            options={CENTIMETERS.map((value) => ({ value, label: `${value} cm` }))}
            onChange={(centimeters) => setSize({ ...size, centimeters })}
          />
        )}
      </div>
      <button
        type="button"
        className="button button-main button-large"
        disabled={!scene}
        onClick={() =>
          run(async (current) => {
            download(await exportCode(current, format, size), fileName(name, format))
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
          disabled={!scene}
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
          disabled={!scene}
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
            disabled={!scene}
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
      <div role="status" className="min-h-6 text-balance text-center">
        {message ??
          (scene && (
            <>
              {verdict === 'good' && !adjusted && (
                <span className="inline-flex items-center gap-1.5">
                  <Check aria-hidden="true" />
                  Beolvasható
                </span>
              )}
              {verdict === 'good' && adjusted && 'Sötétebb színnel, hogy beolvasható legyen.'}
              {verdict === 'dense' && 'Sok adat van benne, legalább 10 cm-esre nyomtasd.'}
              {verdict === 'unknown' && 'Próbáld ki a telefonoddal, mielőtt kinyomtatod.'}
            </>
          ))}
      </div>
    </div>
  )
}
