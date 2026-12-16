'use client'

import { BARCODES, type BarcodeKind } from '@/core/barcode'
import { PLACEHOLDER } from '@/core/batch'
import { BARCODE_LABELS } from '@/core/payloads/barcode'
import { Choice } from './Choice'
import { FileButton } from './FileButton'

export interface BatchInput {
  symbol: 'qr' | BarcodeKind
  mode: 'list' | 'numbers'
  text: string
  pattern: string
  from: number
  to: number
}

export const emptyBatch: BatchInput = {
  symbol: 'qr',
  mode: 'list',
  text: '',
  pattern: '',
  from: 1,
  to: 100,
}

const SYMBOLS = [
  { value: 'qr', label: 'QR-kód' },
  ...BARCODES.map((value) => ({ value, label: BARCODE_LABELS[value] })),
] as const

const MODES = [
  { id: 'list', label: 'Lista' },
  { id: 'numbers', label: 'Sorszámozás' },
] as const

export function BatchPanel({
  input,
  onChange,
}: {
  input: BatchInput
  onChange(input: BatchInput): void
}) {
  const number = (key: 'from' | 'to', label: string) => (
    <label className="grid flex-1 gap-1.5 font-semibold">
      {label}
      <input
        type="number"
        className="field"
        min={0}
        value={input[key]}
        onChange={(event) =>
          onChange({ ...input, [key]: Math.max(0, event.target.valueAsNumber || 0) })
        }
      />
    </label>
  )
  const qr = input.symbol === 'qr'
  return (
    <>
      <h2 className="heading mb-0">Tömeggyártás</h2>
      <Choice
        label="Mi készüljön?"
        value={input.symbol}
        options={SYMBOLS}
        onChange={(symbol) => onChange({ ...input, symbol })}
      />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Adatok</legend>
        {MODES.map(({ id, label }) => (
          <label key={id} className="chip">
            <input
              type="radio"
              name="tomeges"
              checked={input.mode === id}
              onChange={() => onChange({ ...input, mode: id })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      {input.mode === 'list' ? (
        <>
          <div className="grid gap-1.5">
            <label htmlFor="lista" className="font-semibold">
              {qr ? 'Soronként egy QR-kód' : 'Soronként egy szám'}
            </label>
            <textarea
              id="lista"
              className="field"
              rows={7}
              placeholder={
                qr
                  ? '1. asztal; pelda.hu/asztal/1\n2. asztal; pelda.hu/asztal/2'
                  : 'Lekvár; 599123456789\nMéz; 599123456790'
              }
              spellCheck={false}
              value={input.text}
              onChange={(event) => onChange({ ...input, text: event.target.value })}
            />
          </div>
          <div>
            <FileButton
              accept=".csv,.txt,text/plain,text/csv"
              onFile={async (file) => onChange({ ...input, text: await file.text() })}
            >
              CSV feltöltése
            </FileButton>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-1.5">
            <label htmlFor="sorminta" className="font-semibold">
              Tartalom, a szám helyén {PLACEHOLDER}
            </label>
            <input
              id="sorminta"
              className="field"
              placeholder={qr ? `pelda.hu/asztal/${PLACEHOLDER}` : `5991234${PLACEHOLDER}`}
              autoCapitalize="none"
              spellCheck={false}
              value={input.pattern}
              onChange={(event) => onChange({ ...input, pattern: event.target.value })}
            />
          </div>
          <div className="flex gap-3">
            {number('from', 'Ettől')}
            {number('to', 'Eddig')}
          </div>
        </>
      )}
    </>
  )
}
