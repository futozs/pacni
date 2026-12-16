import { normalizePhone, singleLine } from '../text'
import { FieldError, type PayloadType, required } from './types'

const escapeText = (text: string) =>
  text
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/([,;])/g, '\\$1')

export const contact: PayloadType = {
  id: 'contact',
  label: 'Névjegy',
  title: 'Névjegy',
  effect: 'Beolvasás után elmenthető a telefon névjegyei közé.',
  fields: [
    { name: 'last', label: 'Vezetéknév', placeholder: 'Kovács' },
    { name: 'first', label: 'Keresztnév', placeholder: 'Anna' },
    { name: 'phone', label: 'Telefonszám', type: 'tel', placeholder: '06 30 123 4567' },
    { name: 'email', label: 'Email', type: 'email', placeholder: 'anna@pelda.hu', optional: true },
    { name: 'company', label: 'Cég', optional: true },
    { name: 'title', label: 'Beosztás', optional: true },
    { name: 'web', label: 'Weboldal', type: 'url', placeholder: 'pelda.hu', optional: true },
    { name: 'street', label: 'Utca, házszám', optional: true },
    { name: 'zip', label: 'Irányítószám', inputMode: 'numeric', optional: true },
    { name: 'city', label: 'Város', optional: true },
    { name: 'note', label: 'Megjegyzés', type: 'textarea', optional: true },
  ],
  build(values) {
    const value = (name: string) => escapeText(values[name] ?? '')
    const last = value('last')
    const first = value('first')
    if (!last && !first && !value('company')) {
      throw new FieldError('last', 'Írj be egy nevet vagy egy céget.')
    }
    const fullName = [last, first].filter(Boolean).join(' ') || value('company')
    const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${last};${first};;;`, `FN:${fullName}`]
    if (value('company')) lines.push(`ORG:${value('company')}`)
    if (value('title')) lines.push(`TITLE:${value('title')}`)
    if (value('phone')) lines.push(`TEL;TYPE=CELL:${normalizePhone(values.phone ?? '')}`)
    if (value('email')) lines.push(`EMAIL:${value('email')}`)
    if (value('web')) {
      const web = singleLine(values.web ?? '')
      lines.push(`URL:${/^https?:/i.test(web) ? web : `https://${web}`}`)
    }
    if (value('street') || value('zip') || value('city')) {
      lines.push(`ADR:;;${value('street')};${value('city')};;${value('zip')};`)
    }
    if (value('note')) lines.push(`NOTE:${value('note')}`)
    lines.push('END:VCARD')
    return lines.join('\r\n')
  },
  name: (values) =>
    [values.last, values.first].filter(Boolean).join(' ') || values.company || 'Névjegy',
}

const icsDate = (local: string) => `${local.replace(/[-:]/g, '').slice(0, 13)}00`

const pad = (value: number) => String(value).padStart(2, '0')

function toUtcStamp(local: string): string {
  const date = new Date(local)
  if (Number.isNaN(date.getTime())) throw new FieldError('start', 'Ez nem érvényes időpont.')
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00Z`
}

export const event: PayloadType = {
  id: 'event',
  label: 'Esemény',
  title: 'Esemény',
  effect: 'Beolvasás után bekerülhet a telefon naptárába.',
  fields: [
    { name: 'title', label: 'Mi lesz?', placeholder: 'Nagyi szülinapja', required: true },
    { name: 'start', label: 'Mikor kezdődik?', type: 'datetime-local', required: true },
    { name: 'end', label: 'Mikor ér véget?', type: 'datetime-local', optional: true },
    { name: 'place', label: 'Hol?', placeholder: 'Szeged, Tisza-part', optional: true },
    { name: 'note', label: 'Megjegyzés', type: 'textarea', optional: true },
  ],
  build(values) {
    const title = required(values, 'title', 'Írd be, mi lesz az esemény.')
    const start = required(values, 'start', 'Add meg, mikor kezdődik.')
    const end = values.end?.trim()
    if (end && icsDate(end) <= icsDate(start)) {
      throw new FieldError('end', 'A vége későbbi legyen, mint a kezdete.')
    }
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Pacni//HU',
      'BEGIN:VEVENT',
      `SUMMARY:${escapeText(title)}`,
      `DTSTART:${toUtcStamp(start)}`,
    ]
    if (end) lines.push(`DTEND:${toUtcStamp(end)}`)
    if (values.place?.trim()) lines.push(`LOCATION:${escapeText(values.place)}`)
    if (values.note?.trim()) lines.push(`DESCRIPTION:${escapeText(values.note)}`)
    lines.push('END:VEVENT', 'END:VCALENDAR')
    return lines.join('\r\n')
  },
  name: (values) => values.title || 'Esemény',
}
