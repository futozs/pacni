import { useSyncExternalStore } from 'react'

export interface Stored<T> {
  useItems(): T[]
  update(change: (current: T[]) => T[]): boolean
}

// One list in localStorage, shared by every component and browser tab.
export function createStored<T>(
  load: (store: Storage) => T[],
  save: (store: Storage, items: T[]) => T[] | null,
): Stored<T> {
  const empty: T[] = []
  let items = empty
  let loaded = false
  const listeners = new Set<() => void>()

  const read = () => {
    try {
      items = load(localStorage)
    } catch {
      items = empty
    }
    loaded = true
  }
  const notify = () => {
    for (const listener of listeners) listener()
  }
  const onStorage = () => {
    read()
    notify()
  }
  const subscribe = (listener: () => void) => {
    if (!listeners.size) window.addEventListener('storage', onStorage)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (!listeners.size) window.removeEventListener('storage', onStorage)
    }
  }
  const snapshot = () => {
    if (!loaded) read()
    return items
  }

  return {
    useItems: () => useSyncExternalStore(subscribe, snapshot, () => empty),
    update(change) {
      const next = change(snapshot())
      let saved: T[] | null = null
      try {
        saved = save(localStorage, next)
      } catch {
        saved = null
      }
      items = saved ?? next
      notify()
      return saved !== null
    },
  }
}
