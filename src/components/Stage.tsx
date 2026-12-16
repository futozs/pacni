'use client'

import { useEffect, useRef } from 'react'
import { blotDrops, blotPolygon } from '@/core/blot'

const DROPS = ['a', 'b', 'c', 'd']

export function Stage({
  image,
  alt,
  seed,
  message,
}: {
  image: string | null
  alt: string
  seed: string
  message: string
}) {
  const stage = useRef<HTMLDivElement>(null)
  const blot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = blot.current
    if (!element) return
    element.style.clipPath = blotPolygon(seed)
    element.dataset.shaped = ''
    const size = element.offsetWidth
    const drops = blotDrops(seed, DROPS.length)
    stage.current?.querySelectorAll<HTMLElement>('.drop').forEach((drop, index) => {
      const { x = 0, y = 0, scale = 0 } = drops[index] ?? {}
      drop.style.transform = `translate(${x * size}px, ${y * size}px) scale(${scale})`
    })
  }, [seed])

  return (
    <div className="stage" ref={stage}>
      <div className="stage-grid" aria-hidden="true" />
      <div ref={blot} className="blot" aria-hidden="true" />
      {DROPS.map((id) => (
        <div key={id} className="drop" aria-hidden="true" />
      ))}
      <div className="code-card">
        {image ? (
          <img src={image} alt={alt} width={400} height={400} className="h-auto w-full" />
        ) : (
          <p className="text-balance text-center text-2xl font-bold text-paper">{message}</p>
        )}
      </div>
    </div>
  )
}
