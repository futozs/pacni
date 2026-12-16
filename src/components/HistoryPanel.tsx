'use client'

import { useState } from 'react'
import { fromFile, type HistoryEntry, merge, toFile } from '@/core/history'
import { resolve } from '@/core/source'
import { makeCode, svgUrl } from '@/lib/code'
import { download, svgFor } from '@/lib/export'
import { historyAvailable, updateHistory, useHistory } from '@/lib/useHistory'
import { FileButton } from './FileButton'
import { Icon } from './Icon'

const PAGE = 12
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
    <li className="flex items-center gap-2 border-b-2 border-grid py-2">
      <button
        type="button"
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-xl p-1 text-left hover:bg-wash"
        onClick={onOpen}
      >
        {image && (
          <img src={image} alt="" width={64} height={64} className="size-16 object-contain" />
        )}
        <span className="grid min-w-0">
          <span className="truncate font-semibold">{entry.name}</span>
          <span className="text-base text-ink-soft">{dates.format(entry.at)}</span>
        </span>
      </button>
      <button
        type="button"
        className="button px-3"
        aria-pressed={entry.pinned}
        aria-label={`${entry.name}: ${entry.pinned ? 'ne tartsa meg' : 'mindig tartsa meg'}`}
        title={entry.pinned ? 'Ne tartsa meg' : 'Mindig tartsa meg'}
        onClick={() =>
          updateHistory((entries) =>
            entries.map((other) =>
              other.id === entry.id ? { ...other, pinned: !other.pinned } : other,
            ),
          )
        }
      >
        <Icon name="pin" />
      </button>
      <button
        type="button"
        className="button px-3"
        aria-label={`${entry.name}: törlés`}
        title="Törlés"
        onClick={onRemove}
      >
        <Icon name="trash" />
      </button>
    </li>
  )
}

export function HistoryPanel({ onOpen }: { onOpen(entry: HistoryEntry): void }) {
  const entries = useHistory()
  const [shown, setShown] = useState(PAGE)
  const [removed, setRemoved] = useState<HistoryEntry[]>([])
  const [message, setMessage] = useState('')

  const remove = (gone: HistoryEntry[]) => {
    const ids = new Set(gone.map((entry) => entry.id))
    updateHistory((current) => current.filter((entry) => !ids.has(entry.id)))
    setRemoved(gone)
    setMessage('')
  }

  const load = async (file: File) => {
    const incoming = fromFile(await file.text())
    if (!incoming) {
      setMessage('Ez nem Pacni előzményfájl.')
      return
    }
    updateHistory((current) => merge(current, incoming))
    setRemoved([])
    setMessage(`${incoming.length} kód visszatöltve.`)
  }

  return (
    <>
      <p>
        {historyAvailable()
          ? 'Csak ezen a gépen látszanak, mi nem kapjuk meg őket. Amit letöltesz, kimásolsz vagy kinyomtatsz, ide kerül.'
          : 'Ez a böngésző most nem enged menteni, például mert privát ablakban vagy. A kódkészítés így is működik.'}
      </p>
      {entries.length > 0 ? (
        <ul>
          {entries.slice(0, shown).map((entry) => (
            <Row
              key={entry.id}
              entry={entry}
              onOpen={() => onOpen(entry)}
              onRemove={() => remove([entry])}
            />
          ))}
        </ul>
      ) : (
        <p className="font-semibold">Még nincs itt semmi.</p>
      )}
      <div role="status">
        {removed.length > 0 && (
          <p className="flex flex-wrap items-center gap-3">
            {removed.length === 1 ? 'Töröltük.' : `${removed.length} kódot töröltünk.`}
            <button
              type="button"
              className="button"
              onClick={() => {
                updateHistory((current) => merge(current, removed))
                setRemoved([])
              }}
            >
              Mégse töröld
            </button>
          </p>
        )}
        {message && <p>{message}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {entries.length > shown && (
          <button type="button" className="button" onClick={() => setShown(shown + PAGE)}>
            Még {Math.min(PAGE, entries.length - shown)} mutatása
          </button>
        )}
        {entries.length > 0 && (
          <>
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
            <button type="button" className="button" onClick={() => remove(entries)}>
              Mindent törlök
            </button>
          </>
        )}
        <FileButton accept=".json,application/json" onFile={load}>
          Visszatöltés fájlból
        </FileButton>
      </div>
    </>
  )
}
