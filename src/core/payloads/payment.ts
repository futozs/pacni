import type { EncodeOptions } from '../encode'
import { compactIban, isValidIban } from '../iban'
import { byteLength, singleLine } from '../text'
import { FieldError, type PayloadType, required, type Values } from './types'

const PAYMENT_ENCODING: EncodeOptions = { ecc: 'M', exact: true, maxVersion: 13 }
const MAX_PAYMENT_BYTES = 331

function iban(values: Values): string {
  const value = compactIban(required(values, 'iban', 'Írd be a számlaszámot (IBAN).'))
  if (!isValidIban(value)) {
    throw new FieldError('iban', 'Ez a számlaszám hibás. Nézd meg, nem maradt-e ki egy szám.')
  }
  return value
}

function limited(values: Values, field: string, limit: number): string {
  const value = singleLine(values[field] ?? '')
  if ([...value].length > limit) {
    throw new FieldError(field, `Ez legfeljebb ${limit} betű lehet.`)
  }
  return value
}

function checkedSize(payload: string): string {
  if (byteLength(payload) > MAX_PAYMENT_BYTES) {
    throw new FieldError('message', 'A közlemény túl hosszú, rövidíts rajta.')
  }
  return payload
}

export const euroTransfer: PayloadType = {
  id: 'euro',
  label: 'Utalás euróban',
  title: 'Utalás euróban',
  effect: 'Az európai banki appok kitöltik belőle az utalást (EPC-kód).',
  sensitive: true,
  plain: true,
  encoding: PAYMENT_ENCODING,
  fields: [
    { name: 'name', label: 'Kinek?', placeholder: 'Kovács Anna', required: true, maxLength: 70 },
    {
      name: 'iban',
      label: 'Számlaszám (IBAN)',
      placeholder: 'DE89 3704 0044 0532 0130 00',
      required: true,
    },
    {
      name: 'amount',
      label: 'Összeg euróban',
      inputMode: 'decimal',
      placeholder: '12,50',
      optional: true,
    },
    { name: 'message', label: 'Közlemény', optional: true, maxLength: 140 },
  ],
  build(values) {
    required(values, 'name', 'Írd be, ki kapja a pénzt.')
    const name = limited(values, 'name', 70)
    const account = iban(values)
    const message = limited(values, 'message', 140)
    const rawAmount = (values.amount ?? '').replace(/\s/g, '').replace(',', '.')
    let amount = ''
    if (rawAmount) {
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(rawAmount) || Number(rawAmount) < 0.01) {
        throw new FieldError('amount', 'Írd így: 12,50')
      }
      amount = `EUR${Number(rawAmount)}`
    }
    const lines = ['BCD', '002', '1', 'SCT', '', name, account, amount, '', '', message]
    return checkedSize(lines.join('\n').replace(/\n+$/, ''))
  },
  name: (values) => `Utalás: ${values.name ?? ''}`,
}

export interface ForintTransfer {
  bic: string
  name: string
  iban: string
  amount?: number
  validUntil: string
  purpose?: string
  message?: string
}

export function buildForintTransfer(transfer: ForintTransfer): string {
  const account = compactIban(transfer.iban)
  if (!account.startsWith('HU') || !isValidIban(account)) {
    throw new FieldError('iban', 'Ez nem érvényes magyar számlaszám.')
  }
  if (!/^[A-Z]{6}[A-Z\d]{2}([A-Z\d]{3})?$/.test(transfer.bic)) {
    throw new FieldError('bic', 'Ez nem érvényes BIC-kód.')
  }
  if (!/^\d{14}\+[12]$/.test(transfer.validUntil)) {
    throw new FieldError('validUntil', 'Az érvényesség formátuma: ÉÉÉÉHHNNóóppmm+Z.')
  }
  if (
    transfer.amount !== undefined &&
    (!Number.isInteger(transfer.amount) || transfer.amount < 1 || transfer.amount > 999_999_999_999)
  ) {
    throw new FieldError('amount', 'Az összeg egész forint legyen.')
  }
  const texts: Values = { name: transfer.name, message: transfer.message ?? '' }
  const fields = [
    'HCT',
    '001',
    '1',
    transfer.bic.padEnd(11, 'X'),
    limited(texts, 'name', 70),
    account,
    transfer.amount === undefined ? '' : `HUF${transfer.amount}`,
    transfer.validUntil,
    transfer.purpose ?? '',
    limited(texts, 'message', 70),
    ...Array<string>(7).fill(''),
  ]
  return checkedSize(`${fields.join('\n')}\n`)
}

export const bitcoin: PayloadType = {
  id: 'bitcoin',
  label: 'Bitcoin',
  title: 'Bitcoin',
  effect: 'A tárca app kitölti belőle a fizetést.',
  sensitive: true,
  fields: [
    { name: 'address', label: 'Bitcoin-cím', placeholder: 'bc1q…', required: true },
    {
      name: 'amount',
      label: 'Összeg (BTC)',
      inputMode: 'decimal',
      placeholder: '0,001',
      optional: true,
    },
    { name: 'label', label: 'Megjegyzés', optional: true },
  ],
  build(values) {
    const address = required(values, 'address', 'Írd be a Bitcoin-címet.')
    if (!/^(bc1[a-z\d]{11,71}|BC1[A-Z\d]{11,71}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/.test(address)) {
      throw new FieldError('address', 'Ez nem Bitcoin-címnek néz ki.')
    }
    const parts: string[] = []
    const amount = (values.amount ?? '').replace(/\s/g, '').replace(',', '.')
    if (amount) {
      if (!/^\d{1,8}(\.\d{1,8})?$/.test(amount) || Number(amount) === 0) {
        throw new FieldError('amount', 'Írd így: 0,001')
      }
      parts.push(`amount=${amount}`)
    }
    if (values.label?.trim()) parts.push(`label=${encodeURIComponent(values.label.trim())}`)
    return `bitcoin:${address}${parts.length ? `?${parts.join('&')}` : ''}`
  },
  name: () => 'Bitcoin-cím',
}
