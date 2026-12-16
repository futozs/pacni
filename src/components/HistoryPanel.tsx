'use client'

import { Pin, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { fromFile, type HistoryEntry, merge, toFile } from '@/core/history'
import { resolve } from '@/core/source'
import { makeCode, svgUrl } from '@/lib/code'
import { download, svgFor } from '@/lib/export'
import { historyStore } from '@/lib/stores'
import { FileButton } from './FileButton'

const PAGE = 12
const SEARCH_FROM = 6
const dates = new Intl.DateTimeFormat('hu-HU', { dateStyle: 'medium', timeStyle: 'short' })

function thumbnail(entry: HistoryEntry): string | null {
  const source = resolve(entry.source)
  if (source.status !== 'ready') return null
  const made = makeCode(source, entry.style)
  return 'code' in made ? svgUrl(svgFor(made.code.scene, 256)) : null
}

function Row({
  entry,
  onOpen,
  onRemove,
}: {
  entry: HistoryEntry
  onOpen(): void
  onRemove(): void
}) {
  const image = thumbnail(entry)
  return (
    <li className="flex items-center gap-1 border-b border-grid py-1.5 last:border-0">
      <button
        type="button"
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg p-1.5 text-left hover:bg-wash"
        onClick={onOpen}
      >
        {image && (
          <img src={image} alt="" width={56} height={56} className="size-14 object-contain" />
        )}
        <span className="grid min-w-0">
          <span className="truncate font-semibold">{entry.name}</span>
          <span className="text-sm text-ink-soft">{dates.format(entry.at)}</span>
        </span>
      </button>
      <button
        type="button"
        className="icon-button"
        aria-pressed={entry.pinned}
        aria-label={`${entry.name}: rögzítés`}
        title="Rögzítés"
        onClick={() =>
          historyStore.update((entries) =>
            entries.map((other) =>
              other.id === entry.id ? { ...other, pinned: !other.pinned } : other,
            ),
          )
        }
      >
        <Pin aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={`${entry.name}: törlés`}
        title="Törlés"
        onClick={onRemove}
      >
        <Trash2 aria-hidden="true" />
      </button>
    </li>
  )
}

export function HistoryPanel({ onOpen }: { onOpen(entry: HistoryEntry): void }) {
  const entries = historyStore.useItems()
  const [shown, setShown] = useState(PAGE)
  const [query, setQuery] = useState('')
  const [removed, setRemoved] = useState<HistoryEntry[]>([])
  const [message, setMessage] = useState('')
  const wanted = query.trim().toLocaleLowerCase('hu')
  const found = wanted
    ? entries.filter((entry) => entry.name.toLocaleLowerCase('hu').includes(wanted))
    : entries
  const loose = entries.filter((entry) => !entry.pinned)

  const remove = (gone: HistoryEntry[]) => {
    const ids = new Set(gone.map((entry) => entry.id))
    historyStore.update((current) => current.filter((entry) => !ids.has(entry.id)))
    setRemoved(gone)
    setMessage('')
  }

  const load = async (file: File) => {
    const incoming = fromFile(await file.text())
    if (!incoming) {
      setMessage('Ez nem Pacni-mentés.')
      return
    }
    historyStore.update((current) => merge(current, incoming))
    setRemoved([])
    setMessage(`${incoming.length} QR-kód visszatöltve.`)
  }

  return (
    <>
      <h2 className="heading mb-0">Előzmények</h2>
      {entries.length >= SEARCH_FROM && (
        <input
          type="search"
          className="field"
          aria-label="Keresés"
          placeholder="Keresés"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      {found.length > 0 ? (
        <ul>
          {found.slice(0, shown).map((entry) => (
            <Row
              key={entry.id}
              entry={entry}
              onOpen={() => onOpen(entry)}
              onRemove={() => remove([entry])}
            />
          ))}
        </ul>
      ) : (
        <p>{wanted ? 'Nincs találat.' : 'Még nincs letöltött QR-kódod.'}</p>
      )}
      <div role="status" className="empty:hidden">
        {removed.length > 0 && (
          <p className="flex flex-wrap items-center gap-3">
            {removed.length === 1 ? 'Törölve.' : `${removed.length} QR-kód törölve.`}
            <button
              type="button"
              className="button"
              onClick={() => {
                historyStore.update((current) => merge(current, removed))
                setRemoved([])
              }}
            >
              Visszavonás
            </button>
          </p>
        )}
        {message && <p>{message}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {found.length > shown && (
          <button type="button" className="button" onClick={() => setShown(shown + PAGE)}>
            Több mutatása
          </button>
        )}
        {entries.length > 0 && (
          <button
            type="button"
            className="button"
            onClick={() =>
              download(
                new Blob([toFile(entries)], { type: 'application/json' }),
                'pacni-elozmenyek.json',
              )
            }
          >
            Mentés fájlba
          </button>
        )}
        <FileButton accept=".json,application/json" onFile={load}>
          Visszatöltés
        </FileButton>
        {loose.length > 0 && (
          <button type="button" className="button" onClick={() => remove(loose)}>
            Összes törlése
          </button>
        )}
      </div>
    </>
  )
}
