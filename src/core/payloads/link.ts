const DANGEROUS = /^\s*(javascript|data|vbscript|file):/i
const SCHEME = /^[a-z][a-z\d+.-]*:/i
const DOMAIN = /^(?:[\p{L}\d](?:[\p{L}\d-]*[\p{L}\d])?\.)+\p{L}{2,}(?::\d{1,5})?(?:[/?#]\S*)?$/u

export const isDangerousLink = (text: string) => DANGEROUS.test(text)

export const looksLikeDomain = (text: string) => DOMAIN.test(text)

export function normalizeLink(text: string): string {
  const link = text.trim()
  return SCHEME.test(link) && !looksLikeDomain(link) ? link : `https://${link}`
}

const REDIRECTORS = new Map([
  ['bit.ly', 'Bitly'],
  ['tinyurl.com', 'TinyURL'],
  ['t.co', 'X (Twitter)'],
  ['ow.ly', 'Hootsuite'],
  ['is.gd', 'is.gd'],
  ['v.gd', 'v.gd'],
  ['cutt.ly', 'Cuttly'],
  ['rebrand.ly', 'Rebrandly'],
  ['tiny.cc', 'Tiny.cc'],
  ['lnkd.in', 'LinkedIn'],
  ['qrco.de', 'QR Code Generator'],
  ['qrs.ly', 'QRStuff'],
  ['me-qr.com', 'ME-QR'],
  ['qr.io', 'QR.io'],
])

function parse(link: string): URL | null {
  try {
    const url = new URL(link)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

export function redirectorOf(link: string): string | null {
  const host = parse(link)?.hostname
  if (!host) return null
  for (const [domain, owner] of REDIRECTORS) {
    if (host === domain || host.endsWith(`.${domain}`)) return owner
  }
  return null
}

const TRACKING =
  /^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|ttclid|twclid|igshid|igsh|mc_cid|mc_eid|_hsenc|_hsmi)$/i

export function withoutTracking(link: string): string {
  const url = parse(link)
  if (!url?.search) return link
  const parts = url.search.slice(1).split('&')
  const kept = parts.filter((part) => !TRACKING.test(part.split('=', 1)[0] ?? ''))
  if (kept.length === parts.length) return link
  const [beforeHash = '', ...hash] = link.split('#')
  const base = beforeHash.split('?', 1)[0]
  return `${base}${kept.length ? `?${kept.join('&')}` : ''}${hash.length ? `#${hash.join('#')}` : ''}`
}
