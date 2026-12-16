export interface OwnedLink {
  slug: string
  key: string
}

const MESSAGES: Record<string, string> = {
  target: 'Hibás link.',
  malicious: 'Ez a weboldal káros oldalak listáján van.',
  limit: 'Túl sok próbálkozás, várj egy percet.',
  missing: 'Ez a QR-kód már nem létezik.',
}

export class LinkError extends Error {}

async function call<T>(path: string, method: string, key?: string, target?: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/links${path}`, {
      method,
      headers: {
        ...(key && { Authorization: `Bearer ${key}` }),
        ...(target && { 'Content-Type': 'application/json' }),
      },
      body: target && JSON.stringify({ target }),
    })
  } catch {
    throw new LinkError('Nincs internetkapcsolat.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new LinkError(MESSAGES[data.error] ?? 'Nem sikerült, próbáld újra.')
  return data
}

export const createLink = (target: string) =>
  call<OwnedLink & { target: string }>('', 'POST', undefined, target)

export async function findLink({
  slug,
  key,
}: OwnedLink): Promise<{ target: string } | { error: string }> {
  try {
    return await call<{ target: string }>(`/${slug}`, 'GET', key)
  } catch (error) {
    if (!(error instanceof LinkError)) throw error
    return { error: error.message }
  }
}

export const changeLink = ({ slug, key }: OwnedLink, target: string) =>
  call<{ target: string }>(`/${slug}`, 'PUT', key, target)

export const deleteLink = ({ slug, key }: OwnedLink) => call(`/${slug}`, 'DELETE', key)
