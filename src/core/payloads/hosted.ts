import { SITE } from '../site'
import { normalizeLink } from './link'
import { parseBase64, toBase64Url } from './raw'
import { FieldError, type PayloadType, required } from './types'

// Everything these pages show travels after the #, which browsers never send to the server.
const page = (kind: 'l' | 'z', data: string) => `${SITE}/m#${kind}.${data}`

export interface LinkPage {
  title: string
  links: { label: string; url: string }[]
}

const isWebLink = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url)
    return (protocol === 'https:' || protocol === 'http:') && hostname.includes('.')
  } catch {
    return false
  }
}

const SEPARATOR = /\s*[;\t]\s*/

export function parseLinks(text: string): LinkPage['links'] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(SEPARATOR)
      const url = normalizeLink(parts.length > 1 ? (parts.pop() ?? '') : line)
      const label = parts.join(' ').trim()
      return { label: label && label !== line ? label : new URL(url).hostname, url }
    })
    .filter(({ url }) => isWebLink(url))
}

export const linkPage: PayloadType = {
  id: 'links',
  label: 'Több link',
  fields: [
    { name: 'title', label: 'Cím', placeholder: 'Kovács Cukrászda', required: true, maxLength: 60 },
    {
      name: 'links',
      label: 'Linkek, soronként egy',
      type: 'textarea',
      placeholder: 'Étlap; pelda.hu/etlap\nInstagram; instagram.com/pelda',
      required: true,
    },
  ],
  build(values) {
    const title = required(values, 'title', 'Írd be a címet.')
    const lines = required(values, 'links', 'Írj be legalább egy linket.')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    for (const line of lines) {
      if (!isWebLink(normalizeLink(line.split(SEPARATOR).at(-1) ?? ''))) {
        throw new FieldError('links', `Hibás link: ${line}`)
      }
    }
    const text = [title, ...lines].join('\n')
    return page('l', toBase64Url(new TextEncoder().encode(text)))
  },
  name: (values) => values.title || 'Több link',
}

export const locked: PayloadType = {
  id: 'locked',
  label: 'Jelszavas',
  sensitive: true,
  fields: [
    { name: 'text', label: 'Titkos üzenet', type: 'textarea', required: true },
    { name: 'password', label: 'Jelszó', required: true },
  ],
  build(values) {
    required(values, 'text', 'Írd be az üzenetet.')
    if ((values.password ?? '').length < 6) {
      throw new FieldError('password', 'Legalább 6 karakter.')
    }
    if (!values.sealed) throw new FieldError('', '')
    return page('z', values.sealed)
  },
  name: () => 'Jelszavas üzenet',
}

export type Hosted = { kind: 'links'; page: LinkPage } | { kind: 'locked'; sealed: string }

export function parseHosted(hash: string): Hosted | null {
  const [, kind, data] = /^#([lz])\.([\w-]+)$/.exec(hash) ?? []
  if (!kind || !data) return null
  if (kind === 'z') return { kind: 'locked', sealed: data }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(parseBase64(data))
    const [title = '', ...lines] = text.split('\n')
    const links = parseLinks(
      lines
        .filter((line) => isWebLink(normalizeLink(line.split(SEPARATOR).at(-1) ?? '')))
        .join('\n'),
    )
    return title && links.length ? { kind: 'links', page: { title, links } } : null
  } catch {
    return null
  }
}
