import type { BarcodeKind } from '../barcode'
import type { EncodeOptions, Payload } from '../encode'

export interface Field {
  name: string
  label: string
  type?:
    | 'text'
    | 'textarea'
    | 'tel'
    | 'email'
    | 'url'
    | 'number'
    | 'date'
    | 'datetime-local'
    | 'select'
    | 'checkbox'
  placeholder?: string
  required?: boolean
  optional?: boolean
  maxLength?: number
  inputMode?: 'numeric' | 'decimal' | 'tel' | 'email' | 'url'
  options?: { value: string; label: string }[]
  initial?: string
}

export type Values = Record<string, string>

export interface PayloadType {
  id: string
  label: string
  fields: Field[]
  sensitive?: boolean
  encoding?: EncodeOptions
  plain?: boolean
  barcode?(values: Values): BarcodeKind
  build(values: Values): Payload
  name(values: Values): string
}

export class FieldError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message)
    this.name = 'FieldError'
  }
}

export function required(values: Values, field: string, message: string): string {
  const value = values[field]?.trim()
  if (!value) throw new FieldError(field, message)
  return value
}
