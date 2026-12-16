'use client'

import { lazy, Suspense, useDeferredValue, useRef, useState } from 'react'
import { type HistoryEntry, remember } from '@/core/history'
import { payloadType, type Values } from '@/core/payloads'
import { resolve, type Source } from '@/core/source'
import { defaultStyle, type QrStyle } from '@/core/style'
import { makeCode, svgUrl } from '@/lib/code'
import { svgFor } from '@/lib/export'
import { updateHistory } from '@/lib/useHistory'
import { useReading } from '@/lib/useReading'
import { ExportPanel } from './ExportPanel'
import { Fold } from './Fold'
import { HistoryPanel } from './HistoryPanel'
import { DetectedNote, Warning } from './Notes'
import { ReadPanel } from './ReadPanel'
import { Stage } from './Stage'
import { TypeForm } from './TypeForm'
import { TypePicker } from './TypePicker'

const StylePanel = lazy(() =>
  import('./StylePanel').then((module) => ({ default: module.StylePanel })),
)
const BatchPanel = lazy(() =>
  import('./BatchPanel').then((module) => ({ default: module.BatchPanel })),
)

export function Studio() {
  const [active, setActive] = useState('auto')
  const [text, setText] = useState('')
  const [asText, setAsText] = useState(false)
  const [forms, setForms] = useState<Record<string, Values>>({})
  const [style, setStyle] = useState<QrStyle>(defaultStyle)
  const [keepSecret, setKeepSecret] = useState(false)
  const top = useRef<HTMLElement>(null)

  const type = payloadType(active)
  const source: Source = type
    ? { mode: 'form', type: active, values: forms[active] ?? {} }
    : { mode: 'auto', text, asText }
  const resolved = resolve(source)

  const shown = useDeferredValue(source)
  const shownStyle = useDeferredValue(style)
  const ready = resolve(shown)
  const made = ready.status === 'ready' ? makeCode(ready, shownStyle) : null
  const code = made && 'code' in made ? made.code : null
  const payload = ready.status === 'ready' ? ready.payload : null
  const name = ready.status === 'ready' ? ready.name : ''
  const verdict = useReading(code, payload)
  const image = code ? svgUrl(svgFor(code.scene, 1024)) : null

  const [seed, setSeed] = useState('pacni')
  const settled = verdict === 'checking' ? seed : `${name}${payload?.length ?? ''}` || 'pacni'
  if (settled !== seed) setSeed(settled)

  const write = (next: string) => {
    setActive('auto')
    setText(next)
    setAsText(false)
  }

  const open = (entry: HistoryEntry) => {
    if (entry.source.mode === 'auto') {
      setActive('auto')
      setText(entry.source.text)
      setAsText(entry.source.asText)
    } else {
      const { type: id, values } = entry.source
      setActive(id)
      setForms((all) => ({ ...all, [id]: values }))
    }
    setStyle(entry.style)
    top.current?.scrollIntoView({ block: 'start' })
  }

  const record = () => {
    if (ready.status !== 'ready' || (ready.sensitive && !keepSecret)) return
    updateHistory((entries) =>
      remember(
        entries,
        { name: ready.name, source: shown, style: shownStyle },
        Date.now(),
        crypto.randomUUID(),
      ),
    )
  }

  const plain = ready.status === 'ready' && ready.plain

  return (
    <>
      <main className="studio" ref={top}>
        <div className="relative z-10 grid content-start gap-6">
          <div className="grid gap-2">
            <h1 className="text-balance text-[min(2.5rem,9.6vw)] font-extrabold leading-[1.05] tracking-tight sm:text-[3.25rem]">
              Írj be bármit, <span className="whitespace-nowrap">QR-kód</span> lesz belőle.
            </h1>
            <p className="text-balance text-xl">Ingyen van, nem jár le, és senki nem követi.</p>
          </div>
          <TypePicker active={active} onPick={setActive} />
          {type ? (
            <TypeForm
              key={type.id}
              type={type}
              values={forms[type.id] ?? {}}
              error={resolved.status === 'invalid' ? resolved : null}
              onChange={(values) => setForms((all) => ({ ...all, [type.id]: values }))}
            />
          ) : (
            <div className="grid gap-2">
              <label htmlFor="adat" className="font-semibold">
                Mi legyen a kódban?
              </label>
              <textarea
                id="adat"
                className="field text-xl"
                rows={3}
                value={text}
                placeholder="Egy link, üzenet, telefonszám…"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => {
                  setText(event.target.value)
                  setAsText(false)
                }}
              />
              {resolved.status === 'ready' &&
                resolved.kind !== 'form' &&
                typeof resolved.payload === 'string' && (
                  <DetectedNote
                    kind={resolved.kind}
                    payload={resolved.payload}
                    asText={asText}
                    onAsText={setAsText}
                    onReplace={write}
                  />
                )}
            </div>
          )}
          {made && 'tooLong' in made && (
            <div role="alert">
              <Warning>
                <p>{made.tooLong}</p>
              </Warning>
            </div>
          )}
          {resolved.status === 'ready' && resolved.sensitive && (
            <label className="flex min-h-12 items-center gap-3">
              <input
                type="checkbox"
                className="size-6 flex-none"
                checked={keepSecret}
                onChange={(event) => setKeepSecret(event.target.checked)}
              />
              Ezt is jegyezd meg ezen a gépen (titkos adat van benne)
            </label>
          )}
        </div>

        <section className="studio-code grid gap-6 py-8 lg:py-0" aria-label="Az elkészült QR-kód">
          <Stage image={image} alt={`QR-kód: ${name}`} seed={seed} message="Ide kerül a kódod" />
          <ExportPanel
            scene={code?.scene ?? null}
            name={name}
            verdict={verdict}
            adjusted={code !== null && !plain && code.style !== shownStyle}
            onFix={() => setStyle({ ...defaultStyle, frame: style.frame, label: style.label })}
            onExported={record}
          />
        </section>

        <div className="relative z-10 grid content-start lg:pt-10">
          <Fold title="Legyen szebb">
            {plain ? (
              <p>Fizetési kódot nem díszítünk, hogy minden banki app biztosan elfogadja.</p>
            ) : (
              <Suspense fallback={<p>Betöltjük…</p>}>
                <StylePanel
                  style={style}
                  preview={image}
                  onChange={(changes) => setStyle((current) => ({ ...current, ...changes }))}
                />
              </Suspense>
            )}
          </Fold>
          <Fold title="Korábbi kódjaid">
            <HistoryPanel onOpen={open} />
          </Fold>
          <Fold title="Mi van egy kész kódban?">
            <ReadPanel onRead={write} />
          </Fold>
          <Fold title="Egyszerre sok kód">
            <Suspense fallback={<p>Betöltjük…</p>}>
              <BatchPanel style={style} />
            </Suspense>
          </Fold>
        </div>
      </main>
      {image && (
        <div className="print-sheet">
          <img src={image} alt="" />
          <p>{name}</p>
        </div>
      )}
    </>
  )
}
