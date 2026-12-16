import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import type { DetectedKind } from '@/core/detect'
import { redirectorOf, withoutTracking } from '@/core/payloads/link'

const KINDS: Record<DetectedKind, string> = {
  text: 'Szöveg',
  link: 'Link',
  email: 'Email cím',
  phone: 'Telefonszám',
  place: 'Hely a térképen',
  wifi: 'Wi-Fi',
  contact: 'Névjegy',
  event: 'Esemény',
  payment: 'Fizetés',
  secret: 'Kétlépcsős azonosító',
  ready: 'Alkalmazáslink',
  dangerous: 'Veszélyes link, a telefonok nem nyitják meg.',
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-pen p-3">
      <TriangleAlert aria-hidden="true" className="flex-none text-pen" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
        {children}
      </div>
    </div>
  )
}

export function DetectedNote({
  kind,
  payload,
  asText,
  onAsText,
  onReplace,
}: {
  kind: DetectedKind
  payload: string
  asText: boolean
  onAsText(asText: boolean): void
  onReplace(text: string): void
}) {
  const owner = kind === 'link' ? redirectorOf(payload) : null
  const clean = kind === 'link' ? withoutTracking(payload) : payload
  return (
    <div className="grid gap-2">
      {(kind !== 'text' || asText) && (
        <div className="flex min-h-11 items-center justify-between gap-x-3">
          <p>{KINDS[kind]}</p>
          <label className="check">
            <input
              type="checkbox"
              checked={asText}
              onChange={(event) => onAsText(event.target.checked)}
            />
            Sima szövegként
          </label>
        </div>
      )}
      {owner && (
        <Warning>
          <p>Rövidített link ({owner}), a szolgáltató bármikor megszüntetheti.</p>
        </Warning>
      )}
      {clean !== payload && (
        <Warning>
          <p>Követés van a linkben.</p>
          <button type="button" className="button" onClick={() => onReplace(clean)}>
            Eltávolítás
          </button>
        </Warning>
      )}
    </div>
  )
}
