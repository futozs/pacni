import { isDangerousLink, looksLikeDomain, normalizeLink } from './payloads/link'
import { parseCoordinates } from './payloads/place'
import { normalizePhone } from './text'

export type DetectedKind =
  | 'text'
  | 'link'
  | 'email'
  | 'phone'
  | 'place'
  | 'wifi'
  | 'contact'
  | 'event'
  | 'payment'
  | 'secret'
  | 'ready'
  | 'dangerous'

export interface Detected {
  kind: DetectedKind
  payload: string
}

const READY: [RegExp, DetectedKind][] = [
  [/^WIFI:/i, 'wifi'],
  [/^(BEGIN:VCARD|MECARD:)/i, 'contact'],
  [/^BEGIN:(VEVENT|VCALENDAR)/i, 'event'],
  [/^(BCD\r?\n00[12]\r?\n|HCT\n001\n)/, 'payment'],
  [/^otpauth:\/\//i, 'secret'],
  [/^geo:/i, 'place'],
  [/^mailto:/i, 'email'],
  [/^tel:/i, 'phone'],
  [/^(sms|smsto|mms|mmsto|bitcoin|ethereum|lightning|upi|facetime|facetime-audio):/i, 'ready'],
]

const EMAIL = /^[^\s@<>()",;:]+@[\p{L}\d-]+(\.[\p{L}\d-]+)+$/u
const PHONE = /^(\+|00|06)[\d\s()/-]+$/

export function detect(input: string): Detected {
  const text = input.trim()
  for (const [pattern, kind] of READY) {
    if (pattern.test(text)) return { kind, payload: kind === 'payment' ? input.trimStart() : text }
  }
  if (isDangerousLink(text)) return { kind: 'dangerous', payload: text }
  if (/^[a-z][a-z\d+.-]*:\/\/\S+$/i.test(text)) return { kind: 'link', payload: text }
  if (EMAIL.test(text)) return { kind: 'email', payload: `mailto:${text}` }
  if (PHONE.test(text)) {
    const phone = normalizePhone(text)
    const digits = phone.replace('+', '').length
    if (digits >= 8 && digits <= 15) return { kind: 'phone', payload: `tel:${phone}` }
  }
  const coordinates = text.includes('.') ? parseCoordinates(text) : null
  if (coordinates) {
    return {
      kind: 'place',
      payload: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates.join(','))}`,
    }
  }
  if (looksLikeDomain(text)) return { kind: 'link', payload: normalizeLink(text) }
  return { kind: 'text', payload: input }
}

export const isSensitiveKind = (kind: DetectedKind) =>
  kind === 'wifi' || kind === 'payment' || kind === 'secret'
