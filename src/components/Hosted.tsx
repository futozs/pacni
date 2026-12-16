'use client'

import { useState, useSyncExternalStore } from 'react'
import { parseHosted } from '@/core/payloads/hosted'
import { unseal } from '@/core/sealed'

const onHash = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

function Locked({ sealed }: { sealed: string }) {
  const [password, setPassword] = useState('')
  const [text, setText] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'wrong'>('idle')

  if (text !== null) {
    return <p className="whitespace-pre-wrap text-xl wrap-anywhere">{text}</p>
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setState('busy')
        const opened = await unseal(sealed, password)
        setText(opened)
        setState(opened === null ? 'wrong' : 'idle')
      }}
    >
      <h1 className="text-2xl font-bold">Jelszavas üzenet</h1>
      <div className="grid gap-1.5">
        <label htmlFor="jelszo" className="font-semibold">
          Jelszó
        </label>
        <input
          id="jelszo"
          type="password"
          className="field"
          autoComplete="off"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <button
        type="submit"
        className="button button-main button-large"
        disabled={!password || state === 'busy'}
      >
        Megnyitás
      </button>
      <p role="status" className="font-semibold text-pen empty:hidden">
        {state === 'wrong' && 'Hibás jelszó.'}
      </p>
    </form>
  )
}

export function Hosted() {
  const hash = useSyncExternalStore(
    onHash,
    () => window.location.hash,
    () => null,
  )
  if (hash === null) return <main className="hosted" />
  const content = parseHosted(hash)
  return (
    <main className="hosted">
      {!content && <h1 className="text-2xl font-bold">Hiányos QR-kód, olvasd be újra.</h1>}
      {content?.kind === 'locked' && <Locked key={hash} sealed={content.sealed} />}
      {content?.kind === 'links' && (
        <>
          <h1 className="text-balance text-center text-2xl font-bold wrap-anywhere">
            {content.page.title}
          </h1>
          <ul className="grid gap-3">
            {content.page.links.map(({ label, url }) => (
              <li key={`${label}${url}`}>
                <a className="hosted-link" href={url} rel="noreferrer nofollow">
                  <span className="font-semibold">{label}</span>
                  <span className="text-sm text-ink-soft">{new URL(url).hostname}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
