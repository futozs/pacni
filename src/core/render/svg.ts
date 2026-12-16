import { TextSink } from './path'
import { drawBackground, type Paint, type Scene } from './scene'

export const escapeXml = (text: string) =>
  text
    .replace(/[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const n = (value: number) => String(Math.round(value * 1000) / 1000)

function gradient(paint: Exclude<Paint, { kind: 'solid' }>, id: string): string {
  const stops = `<stop offset="0" stop-color="${paint.from}"/><stop offset="1" stop-color="${paint.to}"/>`
  return paint.kind === 'linear'
    ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(paint.x1)}" y1="${n(paint.y1)}" x2="${n(paint.x2)}" y2="${n(paint.y2)}">${stops}</linearGradient>`
    : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(paint.cx)}" cy="${n(paint.cy)}" r="${n(paint.r)}">${stops}</radialGradient>`
}

export function toSvg(scene: Scene, pixelsPerModule = 10): string {
  const { width, height } = scene
  const defs: string[] = []
  const body: string[] = []
  if (scene.background) {
    const sink = new TextSink('svg')
    drawBackground(sink, scene)
    body.push(`<path fill="${scene.background}" d="${sink}"/>`)
  }
  for (const shape of scene.shapes) {
    const sink = new TextSink('svg')
    shape.draw(sink)
    const path = sink.toString()
    if (!path) continue
    let fill: string
    if (shape.paint.kind === 'solid') fill = shape.paint.color
    else {
      const definition = gradient(shape.paint, 'g')
      if (!defs.includes(definition)) defs.push(definition)
      fill = 'url(#g)'
    }
    body.push(`<path fill="${fill}" d="${path}"/>`)
  }
  if (scene.logo) {
    const { href, x, y, size } = scene.logo
    body.push(
      `<image href="${escapeXml(href)}" x="${n(x)}" y="${n(y)}" width="${n(size)}" height="${n(size)}"/>`,
    )
  }
  if (scene.label) {
    const { text, color, x, y, size } = scene.label
    body.push(
      `<text x="${n(x)}" y="${n(y + size * 0.35)}" font-family="Arial, Helvetica, sans-serif" font-size="${n(size)}" font-weight="700" text-anchor="middle" fill="${color}">${escapeXml(text)}</text>`,
    )
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width * pixelsPerModule)}" height="${n(height * pixelsPerModule)}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body.join('')}</svg>`
}
