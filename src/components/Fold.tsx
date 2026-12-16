import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

export function Fold({
  title,
  group,
  children,
}: {
  title: string
  group?: string
  children: ReactNode
}) {
  return (
    <details className="fold" name={group}>
      <summary>
        {title}
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className="grid gap-4 pb-4">{children}</div>
    </details>
  )
}
