import type { BarcodeKind } from './barcode'
import { type DetectedKind, detect, isSensitiveKind } from './detect'
import type { EncodeOptions, Payload } from './encode'
import { FieldError, payloadType, type Values } from './payloads'
import { singleLine } from './text'

export type Source =
  { mode: 'auto'; text: string; asText: boolean } | { mode: 'form'; type: string; values: Values }

export type Resolved =
  | { status: 'empty' }
  | { status: 'invalid'; field: string; message: string }
  | {
      status: 'ready'
      payload: Payload
      kind: DetectedKind | 'form'
      name: string
      sensitive: boolean
      plain: boolean
      encoding?: EncodeOptions
      barcode?: BarcodeKind
    }

const NAME_LENGTH = 60

const shorten = (text: string) => {
  const line = [...singleLine(text)]
  return line.length > NAME_LENGTH ? `${line.slice(0, NAME_LENGTH - 1).join('')}…` : line.join('')
}

const NAMES: Partial<Record<DetectedKind, string>> = {
  wifi: 'Wi-Fi',
  contact: 'Névjegy',
  event: 'Esemény',
  payment: 'Fizetés',
  secret: '2FA',
}

export function resolve(source: Source): Resolved {
  if (source.mode === 'form') {
    const type = payloadType(source.type)
    if (!type) return { status: 'empty' }
    try {
      return {
        status: 'ready',
        payload: type.build(source.values),
        kind: 'form',
        name: shorten(type.name(source.values)),
        sensitive: type.sensitive ?? false,
        plain: type.plain ?? false,
        encoding: type.encoding,
        barcode: type.barcode?.(source.values),
      }
    } catch (error) {
      if (!(error instanceof FieldError)) throw error
      return { status: 'invalid', field: error.field, message: error.message }
    }
  }
  if (!source.text.trim()) return { status: 'empty' }
  const { kind, payload } = detect(source.text)
  if (source.asText) {
    return {
      status: 'ready',
      payload: source.text,
      kind: 'text',
      name: shorten(source.text),
      sensitive: isSensitiveKind(kind),
      plain: false,
    }
  }
  return {
    status: 'ready',
    payload,
    kind,
    name: NAMES[kind] ?? shorten(source.text),
    sensitive: isSensitiveKind(kind),
    plain: kind === 'payment',
    encoding: kind === 'payment' ? { ecc: 'M', exact: true } : undefined,
  }
}

export function fileName(name: string, extension: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/[^a-z\d]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
  return `${slug ? `pacni-${slug}` : 'pacni'}.${extension}`
}
