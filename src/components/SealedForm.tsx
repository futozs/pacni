'use client'

import { useEffect, useEffectEvent } from 'react'
import { payloadType, type Values } from '@/core/payloads'
import { seal } from '@/core/sealed'
import { TypeForm } from './TypeForm'

const PAUSE_MS = 300

export function SealedForm({
  values,
  error,
  onChange,
}: {
  values: Values
  error: { field: string; message: string } | null
  onChange(values: Values): void
}) {
  const type = payloadType('locked')
  const { text = '', password = '', sealed } = values
  const finish = useEffectEvent((result: string) => onChange({ text, password, sealed: result }))

  useEffect(() => {
    if (sealed || !text.trim() || password.length < 6) return
    let current = true
    const timer = setTimeout(async () => {
      const result = await seal(text, password)
      if (current) finish(result)
    }, PAUSE_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [text, password, sealed])

  return (
    type && (
      <TypeForm
        type={type}
        values={values}
        error={error}
        onChange={({ sealed: _, ...next }) => onChange(next)}
      />
    )
  )
}
