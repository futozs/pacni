export interface OwnedLink {
  slug: string
  key: string
}

const MESSAGES: Record<string, string> = {
  target: 'Hibás link.',
  malicious: 'Ez a weboldal káros oldalak listáján van.',
  limit: 'Túl sok próbálkozás, várj egy percet.',
  offline: 'A módosítható QR-kód most nem érhető el.',
  missing: 'Ez a QR-kód már nem létezik.',
}

export interface LinkState {
  target: string
  active: boolean
}

export class LinkError extends Error {}

async function call<T>(
  path: string,
  method: string,
  key?: string,
  state?: Partial<LinkState>,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/links${path}`, {
      method,
      headers: {
        ...(key && { Authorization: `Bearer ${key}` }),
        ...(state && { 'Content-Type': 'application/json' }),
      },
      body: state && JSON.stringify(state),
    })
  } catch {
    throw new LinkError('Nincs internetkapcsolat.')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new LinkError(MESSAGES[data.error] ?? 'Nem sikerült, próbáld újra.')
  return data
}

export const createLink = (target: string) =>
  call<OwnedLink & LinkState>('', 'POST', undefined, { target })

export async function findLink({ slug, key }: OwnedLink): Promise<LinkState | { error: string }> {
  try {
    return await call<LinkState>(`/${slug}`, 'GET', key)
  } catch (error) {
    if (!(error instanceof LinkError)) throw error
    return { error: error.message }
  }
}

export const changeLink = ({ slug, key }: OwnedLink, state: LinkState) =>
  call<LinkState>(`/${slug}`, 'PUT', key, state)

export const deleteLink = ({ slug, key }: OwnedLink) => call(`/${slug}`, 'DELETE', key)
