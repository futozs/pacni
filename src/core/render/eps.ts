import { TextSink } from './path'
import { MM, type PdfImage, shading } from './pdf'
import { drawBackground, type Scene } from './scene'

const n = (value: number) => String(Math.round(value * 10000) / 10000)
const rgb = (color: string) =>
  [1, 3, 5].map((at) => n(Number.parseInt(color.slice(at, at + 2), 16) / 255)).join(' ')

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte, index) => {
    const pair = byte.toString(16).padStart(2, '0')
    return index % 40 === 39 ? `${pair}\n` : pair
  }).join('')

export function toEps(scene: Scene, images: PdfImage[], widthMm: number): string {
  const width = widthMm * MM
  const scale = width / scene.width
  const height = scene.height * scale
  const lines = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%BoundingBox: 0 0 ${Math.ceil(width)} ${Math.ceil(height)}`,
    `%%HiResBoundingBox: 0 0 ${n(width)} ${n(height)}`,
    '%%LanguageLevel: 3',
    '%%EndComments',
    '/m {moveto} bind def /l {lineto} bind def /c {curveto} bind def /h {closepath} bind def',
    'gsave',
    `0 ${n(height)} translate ${n(scale)} ${n(-scale)} scale`,
  ]
  if (scene.background) {
    const sink = new TextSink('pdf')
    drawBackground(sink, scene)
    lines.push(`newpath\n${sink}${rgb(scene.background)} setrgbcolor fill`)
  }
  for (const shape of scene.shapes) {
    const sink = new TextSink('pdf')
    shape.draw(sink)
    const path = sink.toString()
    if (!path) continue
    lines.push(
      shape.paint.kind === 'solid'
        ? `newpath\n${path}${rgb(shape.paint.color)} setrgbcolor fill`
        : `gsave newpath\n${path}clip newpath\n${shading(shape.paint)} shfill grestore`,
    )
  }
  for (const image of images) {
    lines.push(
      'gsave /DeviceRGB setcolorspace',
      `${n(image.x)} ${n(image.y)} translate ${n(image.width)} ${n(image.height)} scale`,
      `<< /ImageType 1 /Width ${image.pixelWidth} /Height ${image.pixelHeight} /BitsPerComponent 8 /Decode [0 1 0 1 0 1] /ImageMatrix [${image.pixelWidth} 0 0 ${image.pixelHeight} 0 0] /DataSource currentfile /ASCIIHexDecode filter /DCTDecode filter >> image`,
      `${hex(image.jpeg)}>`,
      'grestore',
    )
  }
  lines.push('grestore', 'showpage', '%%EOF', '')
  return lines.join('\n')
}
