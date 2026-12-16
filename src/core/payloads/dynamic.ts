import { SITE } from '../site'
import { FieldError, type PayloadType } from './types'

export const SLUG = /^[2-9a-hjkmnp-z]{7}$/
export const KEY = /^[\w-]{43}$/

export const dynamic: PayloadType = {
  id: 'dynamic',
  label: 'Módosítható',
  fields: [{ name: 'target', label: 'Link', type: 'url', placeholder: 'pelda.hu', required: true }],
  build(values) {
    if (!SLUG.test(values.slug ?? '')) throw new FieldError('', '')
    return `${SITE}/r/${values.slug}`
  },
  name: (values) => (values.target ?? '').replace(/^https?:\/\//, '') || 'Módosítható QR-kód',
}

export const editLink = (slug: string, key: string) => `${SITE}/#szerkesztes=${slug}.${key}`

export function parseEditHash(hash: string): { slug: string; key: string } | null {
  const [slug = '', key = ''] = hash.replace(/^#szerkesztes=/, '').split('.')
  return SLUG.test(slug) && KEY.test(key) ? { slug, key } : null
}
