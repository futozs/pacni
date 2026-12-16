import { barcode } from './barcode'
import { contact, event } from './contact'
import { dynamic } from './dynamic'
import { linkPage, locked } from './hosted'
import { call, email, sms, whatsapp } from './message'
import { bitcoin, euroTransfer } from './payment'
import { place } from './place'
import { product } from './product'
import { raw } from './raw'
import { social } from './social'
import type { PayloadType } from './types'
import { twoFactor, wifi } from './wifi'

export const payloadTypes: PayloadType[] = [
  wifi,
  barcode,
  dynamic,
  contact,
  event,
  place,
  email,
  sms,
  call,
  whatsapp,
  social,
  linkPage,
  locked,
  euroTransfer,
  bitcoin,
  product,
  twoFactor,
  raw,
]

export const payloadType = (id: string) => payloadTypes.find((type) => type.id === id)

export * from './types'
