import { parseBase64, toBase64Url } from './payloads/raw'

const SALT = 16
const IV = 12
const ITERATIONS = 600_000

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function seal(text: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT))
  const iv = crypto.getRandomValues(new Uint8Array(IV))
  const key = await deriveKey(password, salt)
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(text),
  )
  return toBase64Url(new Uint8Array([...salt, ...iv, ...new Uint8Array(data)]))
}

// Resolves to null when the password is wrong or the data was changed.
export async function unseal(sealed: string, password: string): Promise<string | null> {
  try {
    const bytes = new Uint8Array(parseBase64(sealed))
    const key = await deriveKey(password, bytes.slice(0, SALT))
    const data = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(SALT, SALT + IV) },
      key,
      bytes.slice(SALT + IV),
    )
    return new TextDecoder().decode(data)
  } catch {
    return null
  }
}
