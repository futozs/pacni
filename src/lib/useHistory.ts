import { useSyncExternalStore } from 'react'
import * as history from '@/core/history'

const EMPTY: history.HistoryEntry[] = []
let entries = EMPTY
let loaded = false
let available = true
const listeners = new Set<() => void>()

function read() {
  try {
    entries = history.load(localStorage)
    available = true
  } catch {
    entries = EMPTY
    available = false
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

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) window.removeEventListener('storage', onStorage)
  }
}

function snapshot() {
  if (!loaded) read()
  return entries
}

export function updateHistory(
  change: (current: history.HistoryEntry[]) => history.HistoryEntry[],
): boolean {
  const next = change(snapshot())
  let saved: history.HistoryEntry[] | null = null
  try {
    saved = history.save(localStorage, next)
  } catch {
    saved = null
  }
  available = saved !== null
  entries = saved ?? next
  notify()
  return available
}

export const useHistory = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY)
export const historyAvailable = () => available
