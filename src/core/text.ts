const encoder = new TextEncoder()

export const utf8 = (text: string) => encoder.encode(text)
export const byteLength = (text: string) => utf8(text).length

export const singleLine = (text: string) => text.replace(/[\r\n]+/g, ' ').trim()

export function normalizePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, '')
  if (digits.startsWith('+')) return `+${digits.slice(1).replace(/\+/g, '')}`
  if (digits.startsWith('00')) return `+${digits.slice(2)}`
  if (digits.startsWith('06')) return `+36${digits.slice(2)}`
  return digits
}
