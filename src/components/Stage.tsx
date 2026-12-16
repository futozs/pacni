'use client'

import { useEffect, useRef } from 'react'
import { blotDrops, blotPolygon, cardWidth } from '@/core/blot'

const DROPS = ['a', 'b', 'c', 'd']
const CARD = 0.6

export function Stage({
  image,
  alt,
  seed,
  modules,
  aspect,
  message,
}: {
  image: string | null
  alt: string
  seed: string
  modules: number
  aspect: number
  message: string
}) {
  const stage = useRef<HTMLDivElement>(null)
  const blot = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = blot.current
    if (!element) return
    const width = cardWidth(modules, aspect)
    const extent = { halfWidth: width / 2, halfHeight: (width * aspect) / 2 }
    element.style.clipPath = blotPolygon(seed, extent)
    element.dataset.shaped = ''
    if (card.current) card.current.style.transform = `scale(${width / CARD})`
    const size = element.offsetWidth
    const drops = blotDrops(seed, extent, DROPS.length)
    stage.current?.querySelectorAll<HTMLElement>('.drop').forEach((drop, index) => {
      const { x = 0, y = 0, scale = 0 } = drops[index] ?? {}
      drop.style.transform = `translate(${x * size}px, ${y * size}px) scale(${scale})`
    })
  }, [seed, modules, aspect])

  return (
    <div className="stage" ref={stage}>
      <div ref={blot} className="blot" aria-hidden="true" />
      {DROPS.map((id) => (
        <div key={id} className="drop" aria-hidden="true" />
      ))}
      {image ? (
        <div ref={card} className="code-card">
          <img src={image} alt={alt} width={400} height={400} className="h-auto w-full" />
        </div>
      ) : (
        <p className="relative max-w-[40%] text-balance text-center text-xl font-bold text-paper">
          {message}
        </p>
      )}
    </div>
  )
}
