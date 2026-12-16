import type { PdfImage } from '@/core/render/pdf'
import type { Scene } from '@/core/render/scene'
import { toSvg } from '@/core/render/svg'
import { canvasBlob, drawSvg } from './raster'

export const FORMATS = ['png', 'jpg', 'webp', 'svg', 'pdf', 'eps'] as const
export type Format = (typeof FORMATS)[number]

export const PIXELS = [512, 1024, 2048, 4096] as const
export const CENTIMETERS = [2, 3, 4, 5, 6, 8, 10, 15, 20] as const

export interface Size {
  pixels: number
  centimeters: number
  // Barcodes have a real size, so their SVG is measured in millimetres too.
  svgMm?: number
}

export const DEFAULT_SIZE: Size = { pixels: 2048, centimeters: 5 }

export type SizeUnit = 'any' | 'pixels' | 'centimeters'

export const sizeUnit = (format: Format): SizeUnit =>
  format === 'svg' ? 'any' : format === 'pdf' || format === 'eps' ? 'centimeters' : 'pixels'

const pixelsPerModule = (scene: Scene, pixels: number) =>
  Math.max(1, Math.floor(pixels / Math.max(scene.width, scene.height)))

export const svgFor = (scene: Scene, pixels = DEFAULT_SIZE.pixels) =>
  toSvg(scene, pixelsPerModule(scene, pixels))

export const realSizeSvg = (scene: Scene, widthMm: number) =>
  toSvg(scene, 1).replace(
    /" width="[^"]*" height="[^"]*"/,
    `" width="${widthMm.toFixed(2)}mm" height="${((widthMm * scene.height) / scene.width).toFixed(2)}mm"`,
  )

// PDF and EPS draw the code as paths, only the logo and the label are embedded as pictures.
export async function embeddedImages(scene: Scene): Promise<PdfImage[]> {
  const regions = []
  if (scene.logo) {
    const { x, y, size } = scene.logo
    regions.push({ x, y, width: size, height: size, only: { ...scene, shapes: [], label: null } })
  }
  if (scene.label) {
    const { y, size } = scene.label
    const inset = scene.width * 0.08
    regions.push({
      x: inset,
      y: y - size * 0.62,
      width: scene.width - inset * 2,
      height: size * 1.24,
      only: { ...scene, logo: null, shapes: scene.shapes.slice(0, scene.frameShapes) },
    })
  }
  return Promise.all(
    regions.map(async ({ x, y, width, height, only }) => {
      const scale = 1000 / width
      const svg = toSvg(only, 1).replace(
        /viewBox="[^"]*" width="[^"]*" height="[^"]*"/,
        `viewBox="${x} ${y} ${width} ${height}" width="${Math.round(width * scale)}" height="${Math.round(height * scale)}"`,
      )
      const canvas = await drawSvg(svg, scene.background ?? '#ffffff')
      const jpeg = new Uint8Array(
        await (await canvasBlob(canvas, 'image/jpeg', 0.95)).arrayBuffer(),
      )
      return { jpeg, pixelWidth: canvas.width, pixelHeight: canvas.height, x, y, width, height }
    }),
  )
}

export async function exportCode(scene: Scene, format: Format, size = DEFAULT_SIZE): Promise<Blob> {
  const svg = svgFor(scene, size.pixels)
  switch (format) {
    case 'svg':
      return new Blob([size.svgMm ? realSizeSvg(scene, size.svgMm) : svg], {
        type: 'image/svg+xml',
      })
    case 'pdf': {
      const { singlePage, toPdf } = await import('@/core/render/pdf')
      const page = singlePage(scene, await embeddedImages(scene), size.centimeters * 10)
      return new Blob([toPdf([page]).slice().buffer], { type: 'application/pdf' })
    }
    case 'eps': {
      const { toEps } = await import('@/core/render/eps')
      const eps = toEps(scene, await embeddedImages(scene), size.centimeters * 10)
      return new Blob([eps], { type: 'application/postscript' })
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
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export const copyImage = (scene: Scene) =>
  navigator.clipboard.write([
    new ClipboardItem({ 'image/png': exportCode(scene, 'png', { ...DEFAULT_SIZE, pixels: 1024 }) }),
  ])
