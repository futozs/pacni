'use client'

import { useState } from 'react'
import { MAX_BYTES } from '@/core/encode'
import type { Field, PayloadType, Values } from '@/core/payloads'
import { toBase64 } from '@/core/payloads/raw'
import { FileButton } from './FileButton'

function FieldInput({
  field,
  value,
  error,
  onChange,
  onBlur,
}: {
  field: Field
  value: string
  error: string | null
  onChange(value: string): void
  onBlur(): void
}) {
  const id = `mezo-${field.name}`
  const describedBy = [error && `${id}-hiba`, field.help && `${id}-sugo`].filter(Boolean).join(' ')
  const common = {
    id,
    value,
    onBlur,
    className: 'field',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
  }

  if (field.type === 'checkbox') {
    return (
      <label className="flex min-h-12 items-center gap-3">
        <input
          type="checkbox"
          className="size-6"
          checked={value === 'true'}
          onChange={(event) => onChange(event.target.checked ? 'true' : '')}
        />
        {field.label}
      </label>
    )
  }

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {field.label}
        {field.optional && <span className="font-normal text-ink-soft"> (nem kötelező)</span>}
      </label>
      {field.type === 'textarea' ? (
        <textarea
          {...common}
          rows={3}
          placeholder={field.placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : field.type === 'select' ? (
        <select {...common} onChange={(event) => onChange(event.target.value)}>
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.type === 'url' ? 'text' : (field.type ?? 'text')}
          inputMode={field.type === 'url' ? 'url' : field.inputMode}
          maxLength={field.maxLength}
          placeholder={field.placeholder}
          autoComplete="off"
          autoCapitalize={field.type ? 'none' : undefined}
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {error && (
        <p id={`${id}-hiba`} className="font-semibold text-pen">
          {error}
        </p>
      )}
      {field.help && (
        <p id={`${id}-sugo`} className="text-base text-ink-soft">
          {field.help}
        </p>
      )}
    </div>
  )
}

export function TypeForm({
  type,
  values,
  error,
  onChange,
}: {
  type: PayloadType
  values: Values
  error: { field: string; message: string } | null
  onChange(values: Values): void
}) {
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set())
  const [fileError, setFileError] = useState<string | null>(null)
  const optional = type.fields.filter((field) => field.optional)
  const folded = optional.length > 3 ? optional : []
  const visible = type.fields.filter((field) => !folded.includes(field))

  const input = (field: Field) => (
    <FieldInput
      key={field.name}
      field={field}
      value={values[field.name] ?? field.initial ?? ''}
      error={error?.field === field.name && touched.has(field.name) ? error.message : null}
      onBlur={() => setTouched((names) => new Set(names).add(field.name))}
      onChange={(value) => onChange({ ...values, [field.name]: value })}
    />
  )

  const pickFile = async (file: File) => {
    if (file.size > MAX_BYTES.L) {
      setFileError(
        `Ez a fájl ${Math.ceil(file.size / 1024)} KB, egy QR-kódba viszont csak 2,9 KB fér. Tedd fel a saját tárhelyedre, és a linkjéből csinálj kódot.`,
      )
      return
    }
    setFileError(null)
    const bytes = new Uint8Array(await file.arrayBuffer())
    onChange({ ...values, format: 'base64', data: toBase64(bytes), fileName: file.name })
  }

  return (
    <div className="grid gap-5">
      <p>{type.effect}</p>
      {type.id === 'raw' && (
        <div className="grid justify-items-start gap-2">
          <FileButton onFile={pickFile}>Kis fájl kiválasztása</FileButton>
          {fileError && <p className="font-semibold text-pen">{fileError}</p>}
        </div>
      )}
      {visible.map(input)}
      {folded.length > 0 && (
        <details>
          <summary className="min-h-12 cursor-pointer py-2 font-semibold underline decoration-2 underline-offset-4">
            További adatok
          </summary>
          <div className="grid gap-5 pt-3">{folded.map(input)}</div>
        </details>
      )}
    </div>
  )
}
