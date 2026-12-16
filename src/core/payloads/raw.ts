import { FieldError, type PayloadType, required } from './types'

export function parseHex(text: string): Uint8Array {
  const hex = text.replace(/0x|[\s,:-]/gi, '')
  if (!hex || hex.length % 2 || /[^\da-f]/i.test(hex)) {
    throw new FieldError('data', 'Hibás hexa adat.')
  }
  return Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16))
}

export function parseBase64(text: string): Uint8Array {
  try {
    const binary = atob(text.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    throw new FieldError('data', 'Hibás Base64 adat.')
  }
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export const toBase64Url = (bytes: Uint8Array) =>
  toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export const raw: PayloadType = {
  id: 'raw',
  label: 'Fájl',
  fields: [
    {
      name: 'format',
      label: 'Formátum',
      type: 'select',
      initial: 'base64',
      options: [
        { value: 'base64', label: 'Base64' },
        { value: 'hex', label: 'Hexa' },
      ],
    },
    { name: 'data', label: 'Adat', type: 'textarea', required: true },
  ],
  build(values) {
    const data = required(values, 'data', 'Válassz fájlt, vagy illeszd be az adatot.')
    const bytes = values.format === 'hex' ? parseHex(data) : parseBase64(data)
    if (!bytes.length) throw new FieldError('data', 'Ez üres adat.')
    return bytes
  },
  name: (values) => values.fileName || 'Nyers adat',
}
