'use client'

import { PLACEHOLDER } from '@/core/batch'
import { FileButton } from './FileButton'

export interface BatchInput {
  mode: 'list' | 'numbers'
  text: string
  pattern: string
  from: number
  to: number
}

export const emptyBatch: BatchInput = { mode: 'list', text: '', pattern: '', from: 1, to: 100 }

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
  return (
    <>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="heading">Több QR-kód egyszerre</legend>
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
              Soronként egy QR-kód
            </label>
            <textarea
              id="lista"
              className="field"
              rows={7}
              placeholder={'1. asztal; pelda.hu/asztal/1\n2. asztal; pelda.hu/asztal/2'}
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
              placeholder={`pelda.hu/asztal/${PLACEHOLDER}`}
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
