'use client'

import { History, Layers, type LucideIcon, QrCode, ScanQrCode } from 'lucide-react'
import type { KeyboardEvent } from 'react'

export type Tab = 'create' | 'batch' | 'scan' | 'history'

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: 'create', label: 'Készítés', icon: QrCode },
  { id: 'batch', label: 'Tömeggyártás', icon: Layers },
  { id: 'scan', label: 'Beolvasás', icon: ScanQrCode },
  { id: 'history', label: 'Előzmények', icon: History },
]

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }

export function Tabs({ active, onPick }: { active: Tab; onPick(tab: Tab): void }) {
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = STEPS[event.key]
    if (!step) return
    const next = (index + step + TABS.length) % TABS.length
    const tab = TABS[next]
    if (!tab) return
    onPick(tab.id)
    const buttons = event.currentTarget.parentElement?.querySelectorAll('button')
    buttons?.[next]?.focus()
  }
  return (
    <div role="tablist" aria-label="Pacni" className="tabs">
      {TABS.map(({ id, label, icon: Icon }, index) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`ful-${id}`}
          aria-selected={active === id}
          aria-controls="panel"
          tabIndex={active === id ? 0 : -1}
          className="tab"
          onClick={() => onPick(id)}
          onKeyDown={(event) => move(event, index)}
        >
          <Icon aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  )
}
