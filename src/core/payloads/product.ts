import { FieldError, type PayloadType, required } from './types'

export function isValidGtin(gtin: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(gtin)) return false
  const digits = [...gtin].reverse().map(Number)
  const sum = digits.reduce((total, digit, index) => total + digit * (index % 2 ? 3 : 1), 0)
  return sum % 10 === 0
}

export const product: PayloadType = {
  id: 'product',
  label: 'Termék',
  fields: [
    {
      name: 'gtin',
      label: 'Vonalkód száma (GTIN / EAN)',
      inputMode: 'numeric',
      placeholder: '5901234123457',
      required: true,
    },
    { name: 'domain', label: 'Weboldal', placeholder: 'pelda.hu', optional: true },
    { name: 'lot', label: 'Gyártási tétel', placeholder: 'ABC123', optional: true },
    { name: 'serial', label: 'Sorozatszám', placeholder: '0001', optional: true },
    { name: 'expiry', label: 'Lejárat', type: 'date', optional: true },
  ],
  build(values) {
    const gtin = required(values, 'gtin', 'Írd be a vonalkód számát.').replace(/[\s-]/g, '')
    if (!isValidGtin(gtin)) throw new FieldError('gtin', 'Hibás szám, ellenőrizd a számjegyeket.')
    const domain = (values.domain?.trim() || 'id.gs1.org')
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '')
    if (!/^[\p{L}\d.-]+(\/[^\s?#]*)?$/u.test(domain)) {
      throw new FieldError('domain', 'Hibás webcím.')
    }
    const part = (field: string, limit = 20) => {
      const value = values[field]?.trim() ?? ''
      if (value && !/^[!"%&'()*+,\-./\d:;<=>?A-Z_a-z]+$/.test(value)) {
        throw new FieldError(field, 'Csak ékezet nélküli betű, szám és írásjel lehet.')
      }
      if (value.length > limit) throw new FieldError(field, `Legfeljebb ${limit} karakter.`)
      return encodeURIComponent(value)
    }
    const lot = part('lot')
    const serial = part('serial')
    const expiry = values.expiry?.trim()
    return [
      `https://${domain}/01/${gtin.padStart(14, '0')}`,
      lot && `/10/${lot}`,
      serial && `/21/${serial}`,
      expiry && `?17=${expiry.slice(2).replace(/-/g, '')}`,
    ]
      .filter(Boolean)
      .join('')
  },
  name: (values) => `Termék: ${values.gtin ?? ''}`,
}
