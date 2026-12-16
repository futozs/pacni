'use client'

import { type ReactNode, useState } from 'react'
import { Icon } from './Icon'

export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [opened, setOpened] = useState(false)
  return (
    <details className="fold" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary>
        <h2>{title}</h2>
        <Icon name="plus" />
      </summary>
      {opened && <div className="grid gap-6 pb-10 pt-2">{children}</div>}
    </details>
  )
}
