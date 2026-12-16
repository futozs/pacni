'use client'

import { useRef, useState } from 'react'
import { MAX_BATCH, parseBatch, uniqueNames } from '@/core/batch'
import { fileName, resolve } from '@/core/source'
import type { QrStyle } from '@/core/style'
import { makeCode } from '@/lib/code'
import { download, exportCode } from '@/lib/export'
import { checkCode } from '@/lib/reader'
import { FileButton } from './FileButton'

export function BatchPanel({ style }: { style: QrStyle }) {
  const [text, setText] = useState('')
  const [format, setFormat] = useState<'png' | 'svg'>('png')
  const [progress, setProgress] = useState<string | null>(null)
  const [failed, setFailed] = useState<string[]>([])
  const cancelled = useRef(false)
  const rows = parseBatch(text)
  const tooMany = rows.length > MAX_BATCH

  const run = async () => {
    cancelled.current = false
    setFailed([])
    const problems: string[] = []
    const names = uniqueNames(rows.map((row) => fileName(row.name, format)))
    const files: Record<string, Uint8Array> = {}
    for (const [index, row] of rows.entries()) {
      if (cancelled.current) {
        setProgress(null)
        return
      }
      setProgress(`${index + 1} / ${rows.length}`)
      const source = resolve({ mode: 'auto', text: row.data, asText: false })
      const made = source.status === 'ready' ? makeCode(source, style) : null
      if (source.status !== 'ready' || !made || !('code' in made)) {
        problems.push(row.name)
        continue
      }
      const reading = await checkCode(made.code, source.payload)
      if (!reading.clean) {
        problems.push(row.name)
        continue
      }
      const blob = await exportCode(made.code.scene, format, 1024)
      files[names[index] ?? `${index}.${format}`] = new Uint8Array(await blob.arrayBuffer())
    }
    if (Object.keys(files).length) {
      const { zipSync } = await import('fflate')
      const zip = zipSync(files, { level: format === 'svg' ? 6 : 0 })
      download(new Blob([zip.slice().buffer], { type: 'application/zip' }), 'pacni-kodok.zip')
    }
    setFailed(problems)
    setProgress(null)
  }

  return (
    <>
      <p>
        Egy sor, egy kód. Ha nevet is adsz, pontosvesszővel válaszd el, vagy másold be két oszlopban
        az Excelből. A fenti stílus lesz mindegyiken.
      </p>
      <textarea
        className="field"
        rows={5}
        aria-label="Adatok soronként"
        placeholder={'1. asztal;pelda.hu/asztal/1\n2. asztal;pelda.hu/asztal/2'}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <FileButton
          accept=".csv,.txt,text/plain,text/csv"
          onFile={async (file) => setText(await file.text())}
        >
          CSV kiválasztása
        </FileButton>
        {(['png', 'svg'] as const).map((id) => (
          <label key={id} className="chip">
            <input
              type="radio"
              name="tomeges-formatum"
              checked={format === id}
              onChange={() => setFormat(id)}
            />
            {id.toUpperCase()}
          </label>
        ))}
      </div>
      {tooMany && (
        <p className="font-semibold text-pen">
          Egyszerre legfeljebb {MAX_BATCH} kód készülhet, ez most {rows.length}.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {progress ? (
          <>
            <p role="status">Készül: {progress}</p>
            <button
              type="button"
              className="button"
              onClick={() => {
                cancelled.current = true
              }}
            >
              Megállítom
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button"
            disabled={!rows.length || tooMany}
            onClick={() => void run()}
          >
            {rows.length ? `${rows.length} kód letöltése` : 'Kódok letöltése'}
          </button>
        )}
      </div>
      {failed.length > 0 && (
        <p className="text-pen">
          Ezek kimaradtak, mert nem lennének olvashatók: {failed.join(', ')}
        </p>
      )}
    </>
  )
}
