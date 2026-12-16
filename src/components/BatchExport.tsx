'use client'

import { Download } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Barcode } from '@/core/barcode'
import type { BatchRow } from '@/core/batch'
import type { Source } from '@/core/source'
import type { QrStyle } from '@/core/style'
import { type BatchOutput, runBatch } from '@/lib/batch'
import { download, type SizeUnit } from '@/lib/export'
import { Choice } from './Choice'
import { defaultSizeInput, SizeChoice, toSize } from './SizeChoice'

const OUTPUTS: { value: BatchOutput; label: string }[] = [
  { value: 'png', label: 'PNG (ZIP)' },
  { value: 'svg', label: 'SVG (ZIP)' },
  { value: 'pdf', label: 'PDF (ZIP)' },
  { value: 'sheet', label: 'A4-es ív (PDF)' },
]
const UNITS: Record<BatchOutput, SizeUnit> = {
  png: 'pixels',
  svg: 'any',
  pdf: 'centimeters',
  sheet: 'centimeters',
}
const SHOWN_FAILURES = 10

export function BatchExport({
  rows,
  sourceOf,
  barcode,
  qr,
  style,
}: {
  rows: BatchRow[]
  sourceOf(row: BatchRow): Source
  barcode: Barcode | null
  qr: boolean
  style: QrStyle
}) {
  const [output, setOutput] = useState<BatchOutput>('png')
  const [size, setSize] = useState({ ...defaultSizeInput, pixels: 1024 })
  const [named, setNamed] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const [failed, setFailed] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const cancelled = useRef(false)

  const run = async () => {
    cancelled.current = false
    setFailed([])
    setMessage('')
    setDone(0)
    try {
      const result = await runBatch({
        rows,
        sourceOf,
        style,
        output,
        size: toSize(size, barcode),
        named: named && qr,
        cancelled: () => cancelled.current,
        onProgress: setDone,
      })
      if (result?.file) {
        download(result.file, result.name)
        setMessage('Letöltve.')
      }
      setFailed(result?.failed ?? [])
    } catch (error) {
      setMessage('Nem sikerült, próbáld kevesebbel.')
      throw error
    } finally {
      setDone(null)
    }
  }

  return (
    <div className="grid w-full gap-3">
      <div className="flex gap-3">
        <Choice
          label="Formátum"
          value={output}
          options={OUTPUTS}
          onChange={(value) => setOutput(value)}
        />
        <SizeChoice unit={UNITS[output]} barcode={barcode} value={size} onChange={setSize} />
      </div>
      {qr && (
        <label className="check">
          <input
            type="checkbox"
            checked={named}
            onChange={(event) => setNamed(event.target.checked)}
          />
          Név a QR-kód alatt
        </label>
      )}
      {done === null ? (
        <button
          type="button"
          className="button button-main button-large"
          disabled={!rows.length}
          onClick={() => void run()}
        >
          <Download aria-hidden="true" />
          {rows.length ? `${rows.length} ${qr ? 'QR-kód' : 'vonalkód'} letöltése` : 'Letöltés'}
        </button>
      ) : (
        <div className="flex h-14 items-center gap-3">
          <progress className="min-w-0 flex-1" max={rows.length} value={done} aria-label="Készül" />
          <span className="tabular-nums">
            {done + 1} / {rows.length}
          </span>
          <button
            type="button"
            className="button"
            onClick={() => {
              cancelled.current = true
            }}
          >
            Leállítás
          </button>
        </div>
      )}
      <div role="status" className="min-h-12 text-center">
        {message}
        {failed.length > 0 && (
          <p className="text-pen">
            Kimaradt {failed.length}: {failed.slice(0, SHOWN_FAILURES).join(', ')}
            {failed.length > SHOWN_FAILURES && '…'}
          </p>
        )}
      </div>
    </div>
  )
}
