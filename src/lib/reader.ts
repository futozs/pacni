import { readsBack } from '@/core/barcode'
import type { Printed } from '@/core/create'
import { type Payload, payloadBytes } from '@/core/encode'
import { toSvg } from '@/core/render/svg'
import type { Pixels, Reading } from '@/core/verify'
import type { ReaderRequest, ReaderResponse } from '@/workers/reader.worker'
import { drawSvg } from './raster'

type Request = ReaderRequest extends infer R
  ? R extends { id: number }
    ? Omit<R, 'id'>
    : never
  : never

const IDLE_MS = 30_000

let worker: Worker | null = null
let idle: ReturnType<typeof setTimeout> | undefined
let nextId = 0
const waiting = new Map<
  number,
  { resolve(response: ReaderResponse): void; reject(reason: unknown): void }
>()

function stop() {
  worker?.terminate()
  worker = null
}

function start(): Worker {
  const created = new Worker(new URL('../workers/reader.worker.ts', import.meta.url), {
    type: 'module',
  })
  created.onmessage = ({ data }: MessageEvent<ReaderResponse>) => {
    waiting.get(data.id)?.resolve(data)
    waiting.delete(data.id)
    if (!waiting.size) idle = setTimeout(stop, IDLE_MS)
  }
  created.onerror = (event) => {
    for (const { reject } of waiting.values()) reject(new Error(event.message))
    waiting.clear()
    stop()
  }
  return created
}

function ask(request: Request): Promise<ReaderResponse> {
  clearTimeout(idle)
  worker ??= start()
  const id = nextId++
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject })
    worker?.postMessage({ ...request, id }, [request.image.data.buffer])
  })
}

export async function checkCode(code: Printed, payload: Payload): Promise<Reading> {
  const modules = code.scene.width
  const scale = modules > 140 ? 4 : modules > 90 ? 6 : 8
  const canvas = await drawSvg(toSvg(code.scene, scale))
  const image = pixelsOf(canvas)
  if ('barcode' in code) {
    const clean = readsBack(code.barcode, image)
    return { clean, rough: clean }
  }
  const response = await ask({
    task: 'verify',
    image,
    modules,
    expected: Uint8Array.from(payloadBytes(payload)),
  })
  if (response.task !== 'verify') throw new Error('unexpected reader response')
  return response.reading
}

async function readPixels(source: CanvasImageSource, width: number, height: number, limit: number) {
  const scale = Math.min(1, limit / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  canvas
    .getContext('2d', { willReadFrequently: true })
    ?.drawImage(source, 0, 0, canvas.width, canvas.height)
  const response = await ask({ task: 'read', image: pixelsOf(canvas) })
  return response.task === 'read' ? response.text : null
}

export async function readImage(file: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(file)
  try {
    for (const limit of [1600, 800, 400]) {
      const text = await readPixels(bitmap, bitmap.width, bitmap.height, limit)
      if (text !== null) return text
    }
    return null
  } finally {
    bitmap.close()
  }
}

export const readFrame = (video: HTMLVideoElement) =>
  readPixels(video, video.videoWidth, video.videoHeight, 800)

function pixelsOf(canvas: HTMLCanvasElement): Pixels {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('2d canvas is not available')
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
  return { data: new Uint8ClampedArray(data), width, height }
}
