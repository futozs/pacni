export interface BatchRow {
  name: string
  data: string
}

function splitRow(line: string, separator: string): string[] {
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"' && cell === '') quoted = true
    else if (char === separator) {
      cells.push(cell)
      cell = ''
    } else cell += char
  }
  return [...cells, cell]
}

export function parseBatch(text: string): BatchRow[] {
  const lines = text
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim())
  const readyMade = lines.some((line) => /^(WIFI|MECARD):/i.test(line))
  const separator = readyMade
    ? undefined
    : ['\t', ';'].find((candidate) => lines.every((line) => line.includes(candidate)))
  return lines.map((line) => {
    if (!separator) return { name: line.trim(), data: line.trim() }
    const [name = '', ...rest] = splitRow(line, separator)
    const data = rest.join(separator).trim()
    return data ? { name: name.trim(), data } : { name: name.trim(), data: name.trim() }
  })
}

export function uniqueNames(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name) => {
    let candidate = name
    for (let i = 2; used.has(candidate); i++) candidate = name.replace(/(\.[a-z]+)$/, `-${i}$1`)
    used.add(candidate)
    return candidate
  })
}

export const PLACEHOLDER = '{n}'

export function numberedRows(pattern: string, from: number, to: number, digits = 0): BatchRow[] {
  if (!pattern.includes(PLACEHOLDER) || !(to >= from)) return []
  return Array.from({ length: to - from + 1 }, (_, index) => {
    const number = String(from + index).padStart(digits, '0')
    return { name: number, data: pattern.replaceAll(PLACEHOLDER, number) }
  })
}
