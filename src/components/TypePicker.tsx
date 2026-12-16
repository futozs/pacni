'use client'

import {
  AtSign,
  Barcode,
  Bitcoin,
  Calendar,
  ChevronDown,
  Contact,
  Euro,
  File,
  Link,
  List,
  Lock,
  type LucideIcon,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  ShieldCheck,
  Wifi,
} from 'lucide-react'
import { useState } from 'react'
import { payloadTypes } from '@/core/payloads'

const ICONS: Record<string, LucideIcon> = {
  auto: Link,
  wifi: Wifi,
  contact: Contact,
  event: Calendar,
  place: MapPin,
  email: Mail,
  sms: MessageSquare,
  call: Phone,
  whatsapp: MessageCircle,
  social: AtSign,
  links: List,
  dynamic: Pencil,
  locked: Lock,
  euro: Euro,
  bitcoin: Bitcoin,
  barcode: Barcode,
  product: Package,
  twoFactor: ShieldCheck,
  raw: File,
}

const all = [{ id: 'auto', label: 'URL / bármi' }, ...payloadTypes]
const FIRST = 4

export function TypePicker({ active, onPick }: { active: string; onPick(id: string): void }) {
  const [open, setOpen] = useState(false)
  const first = all.slice(0, FIRST)
  const chosen = all.find(({ id }) => id === active)
  const closed = chosen && !first.includes(chosen) ? [...first.slice(0, FIRST - 1), chosen] : first
  return (
    <fieldset>
      <legend className="heading">Válassz típust</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(open ? all : closed).map(({ id, label }) => {
          const Icon = ICONS[id] ?? File
          return (
            <label key={id} className="type">
              <input
                type="radio"
                name="tipus"
                value={id}
                checked={active === id}
                onChange={() => onPick(id)}
                onClick={(event) => {
                  // Arrow keys fire clicks too, without a pointer: those must not fold the list.
                  if (event.detail > 0) setOpen(false)
                }}
              />
              <Icon aria-hidden="true" />
              {label}
            </label>
          )
        })}
      </div>
      <button
        type="button"
        className="button button-quiet mt-2 w-full"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Kevesebb' : 'Továbbiak'}
        <ChevronDown aria-hidden="true" className={open ? 'rotate-180' : undefined} />
      </button>
    </fieldset>
  )
}
