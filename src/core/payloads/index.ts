import { contact, event } from './contact'
import { call, email, sms, whatsapp } from './message'
import { bitcoin, euroTransfer } from './payment'
import { place } from './place'
import { raw } from './raw'
import type { PayloadType } from './types'
import { twoFactor, wifi } from './wifi'

export const payloadTypes: PayloadType[] = [
  wifi,
  contact,
  event,
  place,
  email,
  sms,
  call,
  whatsapp,
  euroTransfer,
  bitcoin,
  twoFactor,
  raw,
]

export const payloadType = (id: string) => payloadTypes.find((type) => type.id === id)

export * from './types'
