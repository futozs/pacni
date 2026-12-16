import type { Source } from './source'
import { isLogo, parseStyle, type QrStyle } from './style'

export interface HistoryEntry {
  id: string
  at: number
  name: string
  source: Source
  style: QrStyle
  pinned: boolean
}

export const MAX_ENTRIES = 200
const ENTRIES_KEY = 'pacni:elozmeny:v1'
const LOGOS_KEY = 'pacni:logok:v1'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Logos = Record<string, string>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function parseSource(value: unknown): Source | null {
  if (!isRecord(value)) return null
  if (value.mode === 'auto' && typeof value.text === 'string') {
    return { mode: 'auto', text: value.text, asText: value.asText === true }
  }
  if (value.mode === 'form' && typeof value.type === 'string' && isRecord(value.values)) {
    const values: Record<string, string> = {}
    for (const [key, entry] of Object.entries(value.values)) {
      if (typeof entry === 'string') values[key] = entry
    }
    return { mode: 'form', type: value.type, values }
  }
  return null
}

function parseEntry(value: unknown, logos: Logos): HistoryEntry | null {
  if (!isRecord(value)) return null
  const source = parseSource(value.source)
  if (!source || typeof value.id !== 'string' || !Number.isFinite(value.at)) return null
  const style = isRecord(value.style) ? value.style : {}
  const logo = typeof style.logo === 'string' ? (logos[style.logo] ?? style.logo) : null
  return {
    id: value.id,
    at: Number(value.at),
    name: typeof value.name === 'string' ? value.name.slice(0, 100) : '',
    source,
    style: parseStyle({ ...style, logo }),
    pinned: value.pinned === true,
  }
}

function parseJson(text: string | null): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function parseLogos(value: unknown): Logos {
  if (!isRecord(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => isLogo(entry[1])),
  )
}

function logoId(logo: string): string {
  let hash = 5381
  for (let i = 0; i < logo.length; i++) hash = (hash * 33 + logo.charCodeAt(i)) >>> 0
  return `${hash.toString(36)}-${logo.length}`
}

function pack(entries: HistoryEntry[]) {
  const logos: Logos = {}
  const packed = entries.map((entry) => {
    if (!entry.style.logo) return entry
    const id = logoId(entry.style.logo)
    logos[id] = entry.style.logo
    return { ...entry, style: { ...entry.style, logo: id } }
  })
  return { entries: packed, logos }
}

function parseAll(entries: unknown, logos: unknown): HistoryEntry[] {
  if (!Array.isArray(entries)) return []
  const known = parseLogos(logos)
  const seen = new Set<string>()
  return entries
    .map((entry) => parseEntry(entry, known))
    .filter((entry): entry is HistoryEntry => {
      if (!entry || seen.has(entry.id)) return false
      seen.add(entry.id)
      return true
    })
}

export const trim = (entries: HistoryEntry[], limit = MAX_ENTRIES): HistoryEntry[] => {
  const result = [...entries]
  while (result.length > limit) {
    const oldest = result.findLastIndex((entry) => !entry.pinned)
    if (oldest < 0) break
    result.splice(oldest, 1)
  }
  return result
}

const identity = (source: Source) =>
  source.mode === 'form' && source.values.slug ? source.values.slug : JSON.stringify(source)

export function remember(
  entries: HistoryEntry[],
  added: Pick<HistoryEntry, 'name' | 'source' | 'style'> & { pinned?: boolean },
  now: number,
  id: string,
): HistoryEntry[] {
  const previous = entries.find((entry) => identity(entry.source) === identity(added.source))
  const entry: HistoryEntry = previous
    ? { ...previous, ...added, at: now }
    : { pinned: false, ...added, id, at: now }
  return trim([entry, ...entries.filter((other) => other !== previous)])
}

export function load(store: Store): HistoryEntry[] {
  return parseAll(parseJson(store.getItem(ENTRIES_KEY)), parseJson(store.getItem(LOGOS_KEY)))
}

// Returns what was really stored: old entries make room when the browser's quota is full.
export function save(store: Store, entries: HistoryEntry[]): HistoryEntry[] | null {
  let kept = entries
  while (true) {
    try {
      const packed = pack(kept)
      if (!kept.length) {
        store.removeItem(ENTRIES_KEY)
        store.removeItem(LOGOS_KEY)
        return kept
      }
      store.setItem(LOGOS_KEY, JSON.stringify(packed.logos))
      store.setItem(ENTRIES_KEY, JSON.stringify(packed.entries))
      return kept
    } catch {
      const fewer = trim(kept, kept.length - Math.max(1, Math.floor(kept.length / 10)))
      if (fewer.length === kept.length || !fewer.length) return null
      kept = fewer
    }
  }
}

export const toFile = (entries: HistoryEntry[]) =>
  JSON.stringify({ app: 'pacni', version: 1, ...pack(entries) }, null, 2)

export function fromFile(text: string): HistoryEntry[] | null {
  const data = parseJson(text)
  if (!isRecord(data) || data.app !== 'pacni') return null
  return parseAll(data.entries, data.logos)
}

export function merge(current: HistoryEntry[], incoming: HistoryEntry[]): HistoryEntry[] {
  const known = new Set(current.map((entry) => entry.id))
  return trim(
    [...current, ...incoming.filter((entry) => !known.has(entry.id))].sort((a, b) => b.at - a.at),
  )
}
