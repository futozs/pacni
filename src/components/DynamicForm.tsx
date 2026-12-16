'use client'

import { useState } from 'react'
import type { Values } from '@/core/payloads'
import { editLink } from '@/core/payloads/dynamic'
import { normalizeLink } from '@/core/payloads/link'
import { changeLink, createLink, deleteLink, LinkError } from '@/lib/links'

export function DynamicForm({
  values,
  onChange,
  onSaved,
  onDeleted,
}: {
  values: Values
  onChange(values: Values): void
  onSaved(values: Values): void
  onDeleted(): void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const { target = '', saved = '', slug, key } = values
  const active = values.active !== 'false'
  const owned = slug && key ? { slug, key } : null

  const run = async (task: () => Promise<string>) => {
    setBusy(true)
    setMessage(null)
    try {
      setMessage({ text: await task() })
    } catch (error) {
      if (!(error instanceof LinkError)) throw error
      setMessage({ text: error.message, bad: true })
    } finally {
      setBusy(false)
    }
  }

  const save = () =>
    run(async () => {
      const link = normalizeLink(target)
      const result = owned
        ? { ...owned, ...(await changeLink(owned, { target: link, active })) }
        : await createLink(link)
      onSaved({ ...result, saved: result.target, active: String(result.active) })
      return owned ? 'Módosítva.' : 'Elkészült. Az Előzményekben bármikor megtalálod.'
    })

  const toggle = () =>
    run(async () => {
      if (!owned) throw new Error('unreachable')
      const state = await changeLink(owned, { target: saved, active: !active })
      onSaved({ ...values, saved: state.target, active: String(state.active) })
      return state.active ? 'Bekapcsolva.' : 'Kikapcsolva, beolvasáskor nem nyílik meg semmi.'
    })

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div className="grid gap-1.5">
        <label htmlFor="mezo-target" className="font-semibold">
          {owned ? 'Ide visz a QR-kód' : 'Link'}
        </label>
        <input
          id="mezo-target"
          className="field"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="pelda.hu"
          value={target}
          onChange={(event) => onChange({ ...values, target: event.target.value })}
        />
      </div>
      <div className={owned ? 'grid grid-cols-2 gap-2' : 'grid'}>
        <button
          type="submit"
          className="button button-main"
          disabled={busy || !target.trim() || target === saved}
        >
          {owned ? 'Módosítás' : 'QR-kód létrehozása'}
        </button>
        {owned && (
          <>
            <button type="button" className="button" disabled={busy} onClick={toggle}>
              {active ? 'Kikapcsolás' : 'Bekapcsolás'}
            </button>
            <button
              type="button"
              className="button"
              onClick={() =>
                run(async () => {
                  await navigator.clipboard.writeText(editLink(owned.slug, owned.key))
                  return 'Kimásolva. Ezzel a linkkel más gépről is módosíthatod.'
                })
              }
            >
              Szerkesztőlink
            </button>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                if (!window.confirm('Törlöd? A kinyomtatott QR-kód sem fog működni.')) return
                void run(async () => {
                  await deleteLink(owned)
                  onDeleted()
                  return 'Törölve.'
                })
              }}
            >
              Törlés
            </button>
          </>
        )}
      </div>
      <p className="text-sm text-ink-soft">
        A QR-kódba egy qr.futozs.hu köztes link kerül, és az visz tovább a te oldaladra. Itt
        bármikor átírhatod, hová vigyen, vagy kikapcsolhatod. Nem követjük, ki olvassa be. Ha a
        qr.futozs.hu egyszer megszűnik, ezek a QR-kódok sem működnek tovább, erre nem vállalunk
        garanciát.
      </p>
      <p role="status" className={message?.bad ? 'font-semibold text-pen' : undefined}>
        {message?.text}
      </p>
    </form>
  )
}
