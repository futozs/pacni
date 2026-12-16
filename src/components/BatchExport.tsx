'use client'

import { Download } from 'lucide-react'
import { useRef, useState } from 'react'
import type { BatchRow } from '@/core/batch'
import type { QrStyle } from '@/core/style'
import { type BatchOutput, runBatch } from '@/lib/batch'
import { CENTIMETERS, DEFAULT_SIZE, download } from '@/lib/export'
import { Choice } from './ExportPanel'

const OUTPUTS: { value: BatchOutput; label: string }[] = [
  { value: 'png', label: 'PNG (ZIP)' },
  { value: 'svg', label: 'SVG (ZIP)' },
  { value: 'pdf', label: 'PDF (ZIP)' },
  { value: 'sheet', label: 'A4-es ív (PDF)' },
]
const SHOWN_FAILURES = 10

export function BatchExport({ rows, style }: { rows: BatchRow[]; style: QrStyle }) {
  const [output, setOutput] = useState<BatchOutput>('png')
  const [centimeters, setCentimeters] = useState(DEFAULT_SIZE.centimeters)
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
        style,
        output,
        centimeters,
        named,
        cancelled: () => cancelled.current,
        onProgress: setDone,
      })
      if (result?.file) {
        download(result.file, result.name)
        setMessage('Letöltve.')
      }
      setFailed(result?.failed ?? [])
    } catch (error) {
      setMessage('Nem sikerült, próbáld kevesebb QR-kóddal.')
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
        {(output === 'pdf' || output === 'sheet') && (
          <Choice
            label="Méret"
            value={centimeters}
            options={CENTIMETERS.map((value) => ({ value, label: `${value} cm` }))}
            onChange={(value) => setCentimeters(value)}
          />
        )}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={named}
          onChange={(event) => setNamed(event.target.checked)}
        />
        Név a QR-kód alatt
      </label>
      {done === null ? (
        <button
          type="button"
          className="button button-main button-large"
          disabled={!rows.length}
          onClick={() => void run()}
        >
          <Download aria-hidden="true" />
          {rows.length ? `${rows.length} QR-kód letöltése` : 'Letöltés'}
        </button>
      ) : (
        <div className="grid gap-2">
          <progress className="w-full" max={rows.length} value={done} aria-label="Készül" />
          <div className="flex items-center justify-between gap-3">
            <p>
              {done + 1} / {rows.length}
            </p>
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
        </div>
      )}
      <div role="status" className="min-h-6 text-center">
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
