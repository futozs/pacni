import { onWhite, type Pixels, type Reading, readText, verify } from '@/core/verify'

export type ReaderRequest =
  | { id: number; task: 'verify'; image: Pixels; modules: number; expected: Uint8Array }
  | { id: number; task: 'read'; image: Pixels }

export type ReaderResponse =
  | { id: number; task: 'verify'; reading: Reading }
  | { id: number; task: 'read'; text: string | null }

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ReaderRequest>) => void) | null
  postMessage(message: ReaderResponse): void
}

scope.onmessage = ({ data }) => {
  if (data.task === 'verify') {
    const reading = verify(data.image, data.modules, data.expected)
    scope.postMessage({ id: data.id, task: 'verify', reading })
  } else {
    scope.postMessage({ id: data.id, task: 'read', text: readText(onWhite(data.image)) })
  }
}
