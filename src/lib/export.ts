import type { Scene } from '@/core/render/scene'
import { toSvg } from '@/core/render/svg'
import { canvasBlob, drawSvg } from './raster'

export const FORMATS = ['png', 'svg', 'pdf', 'jpg', 'webp'] as const
export type Format = (typeof FORMATS)[number]

export const SIZES = [512, 1024, 2048, 4096] as const
export const DEFAULT_SIZE = 2048

const PDF_WIDTH_MM = 80

const pixelsPerModule = (scene: Scene, size: number) =>
  Math.max(1, Math.floor(size / Math.max(scene.width, scene.height)))

export const svgFor = (scene: Scene, size = DEFAULT_SIZE) =>
  toSvg(scene, pixelsPerModule(scene, size))

async function pdfImages(scene: Scene) {
  const paper = scene.background ?? '#ffffff'
  const regions = []
  if (scene.logo) {
    const { x, y, size } = scene.logo
    regions.push({ x, y, width: size, height: size, only: { ...scene, shapes: [], label: null } })
  }
  if (scene.label) {
    const { y, size } = scene.label
    const boxed = scene.radius > 0
    const inset = scene.width * 0.05
    regions.push({
      x: inset,
      y: y - size * 0.7,
      width: scene.width - inset * 2,
      height: size * 1.4,
      only: { ...scene, logo: null, shapes: boxed ? scene.shapes.slice(0, 1) : [] },
    })
  }
  return Promise.all(
    regions.map(async ({ x, y, width, height, only }) => {
      const scale = 1200 / width
      const svg = toSvg(only, 1).replace(
        /viewBox="[^"]*" width="[^"]*" height="[^"]*"/,
        `viewBox="${x} ${y} ${width} ${height}" width="${Math.round(width * scale)}" height="${Math.round(height * scale)}"`,
      )
      const canvas = await drawSvg(svg, paper)
      const jpeg = new Uint8Array(
        await (await canvasBlob(canvas, 'image/jpeg', 0.95)).arrayBuffer(),
      )
      return { jpeg, pixelWidth: canvas.width, pixelHeight: canvas.height, x, y, width, height }
    }),
  )
}

export async function exportCode(scene: Scene, format: Format, size = DEFAULT_SIZE): Promise<Blob> {
  const svg = svgFor(scene, size)
  switch (format) {
    case 'svg':
      return new Blob([svg], { type: 'image/svg+xml' })
    case 'pdf': {
      const { toPdf } = await import('@/core/render/pdf')
      const pdf = toPdf(scene, PDF_WIDTH_MM, await pdfImages(scene))
      return new Blob([pdf.slice().buffer], { type: 'application/pdf' })
    }
    case 'png':
      return canvasBlob(await drawSvg(svg), 'image/png')
    case 'webp':
      return canvasBlob(await drawSvg(svg), 'image/webp', 1)
    case 'jpg':
      return canvasBlob(await drawSvg(svg, scene.background ?? '#ffffff'), 'image/jpeg', 0.95)
  }
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const copyImage = (scene: Scene) =>
  navigator.clipboard.write([new ClipboardItem({ 'image/png': exportCode(scene, 'png', 1024) })])
