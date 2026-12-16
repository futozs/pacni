import { parseStyle, type QrStyle } from './style'

export interface Template {
  id: string
  name: string
  style: QrStyle
}

const KEY = 'pacni:stilusok:v1'

type Store = Pick<Storage, 'getItem' | 'setItem'>

export function loadTemplates(store: Store): Template[] {
  let data: unknown
  try {
    data = JSON.parse(store.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(data)) return []
  return data.flatMap((item: Partial<Template> | null) =>
    typeof item?.id === 'string' && typeof item.name === 'string'
      ? [{ id: item.id, name: item.name.slice(0, 40), style: parseStyle(item.style) }]
      : [],
  )
}

export const saveTemplates = (store: Store, templates: Template[]) =>
  store.setItem(KEY, JSON.stringify(templates))
