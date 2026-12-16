import type { Barcode } from '@/core/barcode'
import { CENTIMETERS, DEFAULT_SIZE, PIXELS, type Size, type SizeUnit } from '@/lib/export'
import { Choice } from './Choice'

export interface SizeInput {
  pixels: number
  centimeters: number
  magnification: number
}

export const defaultSizeInput: SizeInput = { ...DEFAULT_SIZE, magnification: 1 }

const zoomOf = (input: SizeInput, barcode: Barcode) =>
  barcode.magnifications.includes(input.magnification) ? input.magnification : 1

export function toSize(input: SizeInput, barcode: Barcode | null): Size {
  if (!barcode) return input
  const svgMm = barcode.widthMm * zoomOf(input, barcode)
  return { ...input, centimeters: svgMm / 10, svgMm }
}

export function SizeChoice({
  unit,
  barcode,
  value,
  onChange,
}: {
  unit: SizeUnit
  barcode: Barcode | null
  value: SizeInput
  onChange(value: SizeInput): void
}) {
  if (unit === 'pixels') {
    return (
      <Choice
        label="Méret"
        value={value.pixels}
        options={PIXELS.map((pixels) => ({ value: pixels, label: `${pixels} px` }))}
        onChange={(pixels) => onChange({ ...value, pixels })}
      />
    )
  }
  if (barcode) {
    const options = barcode.magnifications.map((magnification) => {
      const width = barcode.widthMm * magnification
      const height = (width * barcode.scene.height) / barcode.scene.width
      return { value: magnification, label: `${Math.round(width)} × ${Math.round(height)} mm` }
    })
    return (
      <Choice
        label="Méret"
        value={zoomOf(value, barcode)}
        options={options}
        onChange={(magnification) => onChange({ ...value, magnification })}
      />
    )
  }
  if (unit === 'any') {
    return (
      <Choice
        label="Méret"
        value="any"
        options={[{ value: 'any', label: 'Bármekkora' }]}
        disabled
        onChange={() => {}}
      />
    )
  }
  return (
    <Choice
      label="Méret"
      value={value.centimeters}
      options={CENTIMETERS.map((centimeters) => ({
        value: centimeters,
        label: `${centimeters} cm`,
      }))}
      onChange={(centimeters) => onChange({ ...value, centimeters })}
    />
  )
}
