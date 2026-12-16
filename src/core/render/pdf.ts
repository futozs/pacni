import { zlibSync } from 'fflate'
import { TextSink } from './path'
import { drawBackground, type Paint, type Scene } from './scene'

export interface PdfImage {
  jpeg: Uint8Array
  pixelWidth: number
  pixelHeight: number
  x: number
  y: number
  width: number
  height: number
}

export interface Placed {
  scene: Scene
  images: PdfImage[]
  x: number
  y: number
  width: number
}

export interface PdfPage {
  width: number
  height: number
  items: Placed[]
}

export const MM = 72 / 25.4
const n = (value: number) => String(Math.round(value * 10000) / 10000)
const rgb = (color: string) =>
  [1, 3, 5].map((at) => n(Number.parseInt(color.slice(at, at + 2), 16) / 255)).join(' ')

export function shading(paint: Exclude<Paint, { kind: 'solid' }>): string {
  const fn = `<< /FunctionType 2 /Domain [0 1] /C0 [${rgb(paint.from)}] /C1 [${rgb(paint.to)}] /N 1 >>`
  const shape =
    paint.kind === 'linear'
      ? `/ShadingType 2 /Coords [${[paint.x1, paint.y1, paint.x2, paint.y2].map(n).join(' ')}]`
      : `/ShadingType 3 /Coords [${[paint.cx, paint.cy, 0, paint.cx, paint.cy, paint.r].map(n).join(' ')}]`
  return `<< ${shape} /ColorSpace /DeviceRGB /Function ${fn} /Extend [true true] >>`
}

class PdfWriter {
  private readonly encoder = new TextEncoder()
  private readonly offsets: number[] = []
  private readonly chunks: Uint8Array[] = []
  private length = 0

  constructor() {
    this.write('%PDF-1.4\n')
  }

  private write(data: string | Uint8Array) {
    const bytes = typeof data === 'string' ? this.encoder.encode(data) : data
    this.chunks.push(bytes)
    this.length += bytes.length
  }

  reserve(): number {
    this.offsets.push(0)
    return this.offsets.length
  }

  object(id: number, dictionary: string, stream?: Uint8Array) {
    this.offsets[id - 1] = this.length
    this.write(`${id} 0 obj\n${dictionary}\n`)
    if (stream) {
      this.write('stream\n')
      this.write(stream)
      this.write('\nendstream\n')
    }
    this.write('endobj\n')
  }

  finish(root: number): Uint8Array {
    const start = this.length
    const count = this.offsets.length + 1
    this.write(`xref\n0 ${count}\n0000000000 65535 f \n`)
    for (const offset of this.offsets) {
      this.write(`${String(offset).padStart(10, '0')} 00000 n \n`)
    }
    this.write(`trailer\n<< /Size ${count} /Root ${root} 0 R >>\nstartxref\n${start}\n%%EOF\n`)
    const output = new Uint8Array(this.length)
    let at = 0
    for (const chunk of this.chunks) {
      output.set(chunk, at)
      at += chunk.length
    }
    return output
  }
}

function drawScene(
  { scene, images, x, y, width }: Placed,
  pageHeight: number,
  nameShading: (definition: string) => string,
  nameImage: (image: PdfImage) => string,
): string {
  const scale = width / scene.width
  const content = [`q ${n(scale)} 0 0 ${n(-scale)} ${n(x)} ${n(pageHeight - y)} cm\n`]
  if (scene.background) {
    const sink = new TextSink('pdf')
    drawBackground(sink, scene)
    content.push(`${rgb(scene.background)} rg\n${sink}f\n`)
  }
  for (const shape of scene.shapes) {
    const sink = new TextSink('pdf')
    shape.draw(sink)
    const path = sink.toString()
    if (!path) continue
    content.push(
      shape.paint.kind === 'solid'
        ? `${rgb(shape.paint.color)} rg\n${path}f\n`
        : `q\n${path}W n\n/${nameShading(shading(shape.paint))} sh\nQ\n`,
    )
  }
  for (const image of images) {
    content.push(
      `q ${n(image.width)} 0 0 ${n(-image.height)} ${n(image.x)} ${n(image.y + image.height)} cm /${nameImage(image)} Do Q\n`,
    )
  }
  content.push('Q\n')
  return content.join('')
}

export function toPdf(pages: PdfPage[]): Uint8Array {
  const writer = new PdfWriter()
  const catalog = writer.reserve()
  const tree = writer.reserve()
  const imageIds = new Map<Uint8Array, number>()
  const pageIds: number[] = []

  for (const page of pages) {
    const shadings: string[] = []
    const images: number[] = []
    const nameShading = (definition: string) => {
      if (!shadings.includes(definition)) shadings.push(definition)
      return `S${shadings.indexOf(definition)}`
    }
    const nameImage = (image: PdfImage) => {
      let id = imageIds.get(image.jpeg)
      if (!id) {
        id = writer.reserve()
        imageIds.set(image.jpeg, id)
        writer.object(
          id,
          `<< /Type /XObject /Subtype /Image /Width ${image.pixelWidth} /Height ${image.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>`,
          image.jpeg,
        )
      }
      if (!images.includes(id)) images.push(id)
      return `I${id}`
    }
    const content = page.items
      .map((item) => drawScene(item, page.height, nameShading, nameImage))
      .join('')
    const stream = zlibSync(new TextEncoder().encode(content))
    const contentId = writer.reserve()
    writer.object(contentId, `<< /Filter /FlateDecode /Length ${stream.length} >>`, stream)
    const pageId = writer.reserve()
    pageIds.push(pageId)
    writer.object(
      pageId,
      `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${n(page.width)} ${n(page.height)}] /Contents ${contentId} 0 R /Resources << /Shading << ${shadings.map((entry, i) => `/S${i} ${entry}`).join(' ')} >> /XObject << ${images.map((id) => `/I${id} ${id} 0 R`).join(' ')} >> >> >>`,
    )
  }

  writer.object(catalog, `<< /Type /Catalog /Pages ${tree} 0 R >>`)
  writer.object(
    tree,
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`,
  )
  return writer.finish(catalog)
}

export function singlePage(scene: Scene, images: PdfImage[], widthMm: number): PdfPage {
  const width = widthMm * MM
  const height = (width * scene.height) / scene.width
  return { width, height, items: [{ scene, images, x: 0, y: 0, width }] }
}

const A4 = { width: 210, height: 297, margin: 10, gap: 5 }

export function sheetLayout(widthMm: number, heightMm: number) {
  const howMany = (length: number, item: number) =>
    Math.max(1, Math.floor((length - A4.margin * 2 + A4.gap) / (item + A4.gap)))
  const columns = howMany(A4.width, widthMm)
  const rows = howMany(A4.height, heightMm)
  return { columns, rows, perPage: columns * rows }
}

export function sheetPages(
  items: { scene: Scene; images: PdfImage[] }[],
  widthMm: number,
): PdfPage[] {
  const tallest = Math.max(0, ...items.map(({ scene }) => scene.height / scene.width)) * widthMm
  const { columns, perPage } = sheetLayout(widthMm, tallest)
  const left = (A4.width - columns * widthMm - (columns - 1) * A4.gap) / 2
  const pages: PdfPage[] = []
  items.forEach((item, index) => {
    const spot = index % perPage
    if (spot === 0) pages.push({ width: A4.width * MM, height: A4.height * MM, items: [] })
    pages.at(-1)?.items.push({
      ...item,
      x: (left + (spot % columns) * (widthMm + A4.gap)) * MM,
      y: (A4.margin + Math.floor(spot / columns) * (tallest + A4.gap)) * MM,
      width: widthMm * MM,
    })
  })
  return pages
}
