import type { Metadata } from 'next'
import { Hosted } from '@/components/Hosted'

export const metadata: Metadata = { title: 'Pacni', robots: { index: false } }

export default function Page() {
  return <Hosted />
}
