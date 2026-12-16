import { loadImage } from './raster'

const SIZE = 256
const MAX_FILE = 8 * 1024 * 1024

export class LogoError extends Error {}

function square(draw: (context: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('2d canvas is not available')
  draw(context)
  const png = canvas.toDataURL('image/png')
  return png.length <= 200_000 ? png : canvas.toDataURL('image/webp', 0.9)
}

export async function logoFromFile(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml|avif)$/.test(file.type)) {
    throw new LogoError('Képet válassz: PNG, JPG, WebP vagy SVG.')
  }
  if (file.size > MAX_FILE) throw new LogoError('Ez a kép túl nagy, 8 MB alatt legyen.')
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const width = image.naturalWidth || SIZE
    const height = image.naturalHeight || SIZE
    const scale = SIZE / Math.max(width, height)
    return square((context) => {
      context.imageSmoothingQuality = 'high'
      context.drawImage(
        image,
        (SIZE - width * scale) / 2,
        (SIZE - height * scale) / 2,
        width * scale,
        height * scale,
      )
    })
  } catch {
    throw new LogoError('Ezt a képet nem tudtuk megnyitni.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function logoFromText(text: string, color: string): string {
  return square((context) => {
    context.fillStyle = color
    context.textAlign = 'center'
    context.textBaseline = 'alphabetic'
    const font = (size: number) => `800 ${size}px Arial, Helvetica, sans-serif`
    context.font = font(100)
    const box = context.measureText(text)
    const height = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent
    const size = Math.min((100 * SIZE * 0.96) / box.width, (100 * SIZE * 0.96) / height)
    context.font = font(size)
    const fitted = context.measureText(text)
    const middle = (fitted.actualBoundingBoxAscent - fitted.actualBoundingBoxDescent) / 2
    context.fillText(text, SIZE / 2, SIZE / 2 + middle)
  })
}
