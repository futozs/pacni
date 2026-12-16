'use client'

import { useDeferredValue, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { DIGITS } from '@/core/barcode'
import { type BatchRow, numberedRows, PLACEHOLDER, parseBatch } from '@/core/batch'
import { type HistoryEntry, remember } from '@/core/history'
import { payloadType, type Values } from '@/core/payloads'
import { parseEditHash } from '@/core/payloads/dynamic'
import { resolve, type Source } from '@/core/source'
import { defaultStyle, type QrStyle } from '@/core/style'
import { makeCode, svgUrl } from '@/lib/code'
import { realSizeSvg, svgFor } from '@/lib/export'
import { findLink } from '@/lib/links'
import { historyStore } from '@/lib/stores'
import { useReading } from '@/lib/useReading'
import { BatchExport } from './BatchExport'
import { BatchPanel, emptyBatch } from './BatchPanel'
import { DynamicForm } from './DynamicForm'
import { ExportPanel } from './ExportPanel'
import { HistoryPanel } from './HistoryPanel'
import { DetectedNote, Warning } from './Notes'
import { ScanPanel } from './ScanPanel'
import { SealedForm } from './SealedForm'
import { Stage } from './Stage'
import { StylePanel } from './StylePanel'
import { type Tab, Tabs } from './Tabs'
import { TypeForm } from './TypeForm'
import { TypePicker } from './TypePicker'

const EMPTY_MODULES = 33

export function Studio() {
  const [tab, setTab] = useState<Tab>('create')
  const [active, setActive] = useState('auto')
  const [text, setText] = useState('')
  const [asText, setAsText] = useState(false)
  const [forms, setForms] = useState<Record<string, Values>>({})
  const [batch, setBatch] = useState(emptyBatch)
  const [style, setStyle] = useState<QrStyle>(defaultStyle)
  const [keepSecret, setKeepSecret] = useState(false)
  const [notice, setNotice] = useState('')
  const top = useRef<HTMLElement>(null)

  // The running number fills the digits the prefix leaves free, the check digit comes last.
  const padding =
    batch.symbol === 'qr'
      ? 0
      : DIGITS[batch.symbol] - 1 - batch.pattern.replace(PLACEHOLDER, '').trim().length
  const rows =
    batch.mode === 'list'
      ? parseBatch(batch.text)
      : numberedRows(batch.pattern, batch.from, batch.to, padding)
  const sourceOf = (row: BatchRow): Source =>
    batch.symbol === 'qr'
      ? { mode: 'auto', text: row.data, asText: false }
      : { mode: 'form', type: 'barcode', values: { kind: batch.symbol, number: row.data } }
  const type = payloadType(active)
  const own: Source = type
    ? { mode: 'form', type: active, values: forms[active] ?? {} }
    : { mode: 'auto', text, asText }
  const source: Source = tab === 'batch' ? sourceOf(rows[0] ?? { name: '', data: '' }) : own
  const resolved = resolve(source)

  // The check below restarts whenever the code object changes, so its identity must follow the data.
  const shownKey = useDeferredValue(JSON.stringify(source))
  const shown = useMemo<Source>(() => JSON.parse(shownKey), [shownKey])
  const shownStyle = useDeferredValue(style)
  const ready = useMemo(() => resolve(shown), [shown])
  const made = useMemo(
    () => (ready.status === 'ready' ? makeCode(ready, shownStyle) : null),
    [ready, shownStyle],
  )
  const code = made && 'code' in made ? made.code : null
  const payload = ready.status === 'ready' ? ready.payload : null
  const name = ready.status === 'ready' ? ready.name : ''
  const plain = ready.status === 'ready' && ready.plain
  const verdict = useReading(code, payload)
  const image = code ? svgUrl(svgFor(code.scene, 1024)) : null
  const barcode = code && 'barcode' in code ? code.barcode : null
  const modules = code && ('matrix' in code ? code.matrix.size : code.scene.width)

  const [seed, setSeed] = useState('pacni')
  const settled = verdict === 'checking' ? seed : `${name}${payload?.length ?? ''}` || 'pacni'
  if (settled !== seed) setSeed(settled)

  const setForm = (id: string, values: Values) => setForms((all) => ({ ...all, [id]: values }))

  const write = (next: string) => {
    setActive('auto')
    setText(next)
    setAsText(false)
    setTab('create')
  }

  const open = (entry: HistoryEntry) => {
    if (entry.source.mode === 'auto') {
      setActive('auto')
      setText(entry.source.text)
      setAsText(entry.source.asText)
    } else {
      setActive(entry.source.type)
      setForm(entry.source.type, entry.source.values)
    }
    setStyle(entry.style)
    setTab('create')
    top.current?.scrollIntoView({ block: 'start' })
  }

  const store = (stored: Source, storedName: string, pinned?: boolean) =>
    historyStore.update((entries) =>
      remember(
        entries,
        { name: storedName, source: stored, style: shownStyle, ...(pinned && { pinned }) },
        Date.now(),
        crypto.randomUUID(),
      ),
    )

  const record = () => {
    if (ready.status !== 'ready' || (ready.sensitive && !keepSecret)) return
    store(shown, ready.name)
  }

  // The key to an editable QR code exists only here, so it is saved at once and pinned.
  const saveDynamic = (values: Values) => {
    setForm('dynamic', values)
    const stored: Source = { mode: 'form', type: 'dynamic', values }
    const result = resolve(stored)
    if (result.status === 'ready' && !store(stored, result.name, true)) {
      setNotice('A böngésző nem tudta elmenteni. Másold ki a szerkesztőlinket!')
    }
  }

  const openEditLink = useEffectEvent(async () => {
    const link = parseEditHash(window.location.hash)
    if (!link) return
    window.history.replaceState(null, '', window.location.pathname)
    const result = await findLink(link)
    if ('error' in result) {
      setNotice(result.error)
      return
    }
    setActive('dynamic')
    saveDynamic({
      ...link,
      target: result.target,
      saved: result.target,
      active: String(result.active),
    })
  })
  useEffect(() => {
    void openEditLink()
  }, [])

  const invalid = resolved.status === 'invalid' ? resolved : null

  const form = () => {
    if (!type) {
      return (
        <div className="grid gap-2">
          <label htmlFor="adat" className="font-semibold">
            Írd vagy illeszd be ide
          </label>
          <textarea
            id="adat"
            className="field"
            rows={3}
            value={text}
            placeholder="pelda.hu"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(event) => {
              setText(event.target.value)
              setAsText(false)
            }}
          />
          <div className="min-h-11">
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
        </div>
      )
    }
    const values = forms[type.id] ?? {}
    const onChange = (next: Values) => setForm(type.id, next)
    if (type.id === 'dynamic') {
      return (
        <DynamicForm
          values={values}
          onChange={onChange}
          onSaved={saveDynamic}
          onDeleted={() => {
            setForm('dynamic', {})
            historyStore.update((entries) =>
              entries.filter(
                ({ source: old }) => old.mode !== 'form' || old.values.slug !== values.slug,
              ),
            )
          }}
        />
      )
    }
    if (type.id === 'locked') {
      return <SealedForm values={values} error={invalid} onChange={onChange} />
    }
    return (
      <TypeForm key={type.id} type={type} values={values} error={invalid} onChange={onChange} />
    )
  }

  const wantsBarcode = tab === 'batch' ? batch.symbol !== 'qr' : active === 'barcode'
  const making = tab === 'create' || tab === 'batch'

  return (
    <>
      <main className="studio" data-making={making} ref={top}>
        <h1 className="sr-only">Pacni, ingyenes QR-kód-készítő</h1>
        <div className="studio-input grid content-start gap-4">
          <Tabs active={tab} onPick={setTab} />
          <section id="panel" role="tabpanel" aria-labelledby={`ful-${tab}`} className="panel">
            {tab === 'create' && (
              <>
                <TypePicker active={active} onPick={setActive} />
                {form()}
                {resolved.status === 'ready' && resolved.sensitive && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={keepSecret}
                      onChange={(event) => setKeepSecret(event.target.checked)}
                    />
                    Mentés az előzményekbe
                  </label>
                )}
              </>
            )}
            {tab === 'batch' && <BatchPanel input={batch} onChange={setBatch} />}
            {tab === 'scan' && <ScanPanel onUse={write} />}
            {tab === 'history' && <HistoryPanel onOpen={open} />}
            <div role="alert" className="grid gap-2 empty:hidden">
              {made && 'tooLong' in made && (
                <Warning>
                  <p>{made.tooLong}</p>
                </Warning>
              )}
              {notice && (
                <Warning>
                  <p>{notice}</p>
                </Warning>
              )}
            </div>
          </section>
        </div>

        <section className="studio-code" aria-label="Az elkészült QR-kód">
          <Stage
            image={image}
            alt={barcode ? name : `QR-kód: ${name}`}
            seed={seed}
            modules={modules ?? EMPTY_MODULES}
            message={wantsBarcode ? 'Ide kerül a vonalkód' : 'Ide kerül a QR-kód'}
            aspect={code ? code.scene.height / code.scene.width : 1}
          />
          <div className="w-full max-w-sm">
            {tab === 'batch' ? (
              <BatchExport
                rows={rows}
                sourceOf={sourceOf}
                barcode={barcode}
                qr={batch.symbol === 'qr'}
                style={style}
              />
            ) : (
              <ExportPanel
                scene={code?.scene ?? null}
                barcode={barcode}
                name={name}
                verdict={verdict}
                adjusted={code !== null && !plain && code.style !== shownStyle}
                onFix={() => setStyle({ ...defaultStyle, frame: style.frame, label: style.label })}
                onExported={record}
              />
            )}
          </div>
        </section>

        {making && !plain && !wantsBarcode && (
          <section className="studio-style panel" aria-label="Megjelenés">
            <StylePanel
              style={style}
              preview={image}
              onChange={(changes) => setStyle((current) => ({ ...current, ...changes }))}
            />
          </section>
        )}
      </main>
      {image && (
        <div className="print-sheet">
          {barcode ? (
            <img
              className="real-size"
              src={svgUrl(realSizeSvg(barcode.scene, barcode.widthMm))}
              alt=""
            />
          ) : (
            <>
              <img src={image} alt="" />
              <p>{name}</p>
            </>
          )}
        </div>
      )}
    </>
  )
}
