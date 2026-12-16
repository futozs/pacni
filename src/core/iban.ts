export const compactIban = (input: string) => input.replace(/[\s-]/g, '').toUpperCase()

export function isValidIban(input: string): boolean {
  const iban = compactIban(input)
  if (!/^[A-Z]{2}\d{2}[A-Z\d]{11,30}$/.test(iban)) return false
  if (iban.startsWith('HU') && iban.length !== 28) return false
  let remainder = 0
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    const value = Number.parseInt(char, 36)
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97
  }
  return remainder === 1
}
