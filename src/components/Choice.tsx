import type { ReactNode } from 'react'

export function Choice<T extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string
  value: T
  options: readonly { value: T; label: ReactNode }[]
  disabled?: boolean
  onChange(value: T): void
}) {
  return (
    <label className="grid min-w-0 flex-1 gap-1 text-left text-sm font-semibold">
      {label}
      <select
        className="field"
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const chosen = options.find((option) => String(option.value) === event.target.value)
          if (chosen) onChange(chosen.value)
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
