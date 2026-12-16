import { useEffect, useState } from 'react'
import { createCode, type Printed } from '@/core/create'
import type { Payload } from '@/core/encode'
import { defaultStyle } from '@/core/style'
import { checkCode } from './reader'

export type Verdict = 'checking' | 'good' | 'dense' | 'bad' | 'unknown'

const PAUSE_MS = 150

async function judge(code: Printed, payload: Payload): Promise<Verdict> {
  const reading = await checkCode(code, payload)
  if (reading.clean && reading.rough) return 'good'
  if ('barcode' in code) return 'bad'
  const plain = await checkCode(
    createCode(payload, defaultStyle, { encoding: { ecc: code.matrix.ecc } }),
    payload,
  )
  if (plain.rough) return 'bad'
  return reading.clean ? 'dense' : 'bad'
}

export function useReading(code: Printed | null, payload: Payload | null): Verdict {
  const [result, setResult] = useState<{ code: Printed; verdict: Verdict } | null>(null)

  useEffect(() => {
    if (!code || payload === null) return
    let current = true
    const timer = setTimeout(() => {
      judge(code, payload)
        .catch((): Verdict => 'unknown')
        .then((verdict) => {
          if (current) setResult({ code, verdict })
        })
    }, PAUSE_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [code, payload])

  return result && result.code === code ? result.verdict : 'checking'
}
