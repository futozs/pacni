'use client'

import { useState } from 'react'
import { payloadTypes } from '@/core/payloads'

const FIRST = ['wifi', 'contact', 'event', 'place']

export function TypePicker({ active, onPick }: { active: string; onPick(id: string): void }) {
  const [all, setAll] = useState(false)
  const shown = payloadTypes.filter(({ id }) => all || FIRST.includes(id) || id === active)
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">Mit szeretnél a kódba tenni?</legend>
      {[{ id: 'auto', label: 'Bármi' }, ...shown].map(({ id, label }) => (
        <label key={id} className="chip">
          <input
            type="radio"
            name="tipus"
            value={id}
            checked={active === id}
            onChange={() => onPick(id)}
          />
          {label}
        </label>
      ))}
      {!all && (
        <button type="button" className="button button-quiet" onClick={() => setAll(true)}>
          Több fajta
        </button>
      )}
    </fieldset>
  )
}
