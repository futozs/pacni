const MAX_LENGTH = 2048

export function checkTarget(target: unknown, own: string): string | null {
  if (typeof target !== 'string' || target.length > MAX_LENGTH) return null
  let url: URL
  try {
    url = new URL(target)
  } catch {
    return null
  }
  const { protocol, hostname, username, password } = url
  if (protocol !== 'https:' && protocol !== 'http:') return null
  if (username || password) return null
  // A name with a dot that does not end in a number: no localhost, no IP addresses.
  if (!/\.[a-z][a-z\d-]*$/i.test(hostname) || hostname === own) return null
  return url.href
}

const BLOCKED = new Set(['0.0.0.0', '::'])

// Cloudflare's filtering resolver answers 0.0.0.0 for hosts known to spread malware or phishing.
export async function isMalicious(hostname: string): Promise<boolean> {
  try {
    const response = await fetch(
      `https://security.cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=A`,
      { headers: { Accept: 'application/dns-json' }, signal: AbortSignal.timeout(3000) },
    )
    if (!response.ok) return false
    const { Answer } = (await response.json()) as { Answer?: { data: string }[] }
    return Answer?.some(({ data }) => BLOCKED.has(data)) ?? false
  } catch {
    // An unreachable resolver must not stop people from making links.
    return false
  }
}
