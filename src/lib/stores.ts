import { load, save } from '@/core/history'
import { loadTemplates, saveTemplates } from '@/core/templates'
import { createStored } from './stored'

export const historyStore = createStored(load, save)

export const templateStore = createStored(loadTemplates, (store, items) => {
  saveTemplates(store, items)
  return items
})
