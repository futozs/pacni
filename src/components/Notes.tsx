import type { ReactNode } from 'react'
import type { DetectedKind } from '@/core/detect'
import { redirectorOf, withoutTracking } from '@/core/payloads/link'
import { Icon } from './Icon'

const EFFECTS: Record<DetectedKind, string> = {
  text: 'Ez sima szöveg. Beolvasás után megjelenik a telefonon.',
  link: 'Ez egy link. Beolvasás után megnyílik.',
  email: 'Ez egy email cím. Beolvasás után új levél nyílik neki.',
  phone: 'Ez egy telefonszám. Beolvasás után egy koppintással hívható.',
  place: 'Ez egy hely. Beolvasás után megnyílik a térképen.',
  wifi: 'Ez egy kész Wi-Fi kód. Aki beolvassa, csatlakozhat.',
  contact: 'Ez egy kész névjegy. Beolvasás után elmenthető.',
  event: 'Ez egy kész esemény. Beolvasás után bekerülhet a naptárba.',
  payment: 'Ez egy kész fizetési kód. A banki app tudja beolvasni.',
  secret: 'Ez egy kétlépcsős azonosító. Csak a saját hitelesítő appodba olvasd be.',
  ready: 'Ezt a formátumot a telefon a megfelelő alkalmazással nyitja meg.',
  dangerous: 'Ez programot futtató link. A telefonok nem nyitják meg, inkább ne használd.',
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border-2 border-pen p-4">
      <span className="mt-0.5 flex-none text-pen">
        <Icon name="warning" />
      </span>
      <div className="grid min-w-0 flex-1 justify-items-start gap-2">{children}</div>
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
    <div className="grid gap-3">
      <p className="flex flex-wrap items-center gap-x-2">
        <span>{EFFECTS[kind]}</span>
        {(kind !== 'text' || asText) && (
          <button
            type="button"
            className="button button-quiet -ml-3 sm:ml-0"
            onClick={() => onAsText(!asText)}
          >
            {asText ? 'Mégis felismerjük' : 'Inkább sima szövegként'}
          </button>
        )}
      </p>
      {owner && (
        <Warning>
          <p>
            Ez a link a(z) {owner} szolgáltatón keresztül megy. Ők számolhatják, ki nyitja meg, és
            később ki is kapcsolhatják. Ha tudod, a végső oldal címét írd be.
          </p>
        </Warning>
      )}
      {clean !== payload && (
        <Warning>
          <p>Ebben a linkben követőkód van. Nélküle is ugyanoda visz, és egyszerűbb lesz a kód.</p>
          <button type="button" className="button" onClick={() => onReplace(clean)}>
            Követőkód levágása
          </button>
        </Warning>
      )}
    </div>
  )
}
