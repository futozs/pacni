'use client'

import { useState } from 'react'
import {
  DOTS,
  type DotShape,
  EYES,
  type EyeShape,
  type FrameShape,
  type Gradient,
  LIMITS,
  presets,
  type QrStyle,
} from '@/core/style'
import { sampleUrl } from '@/lib/code'
import { LogoError, logoFromFile, logoFromText } from '@/lib/logo'
import { FileButton } from './FileButton'
import { Icon } from './Icon'

const DOT_LABELS: Record<DotShape, string> = {
  square: 'Kocka',
  rounded: 'Puha',
  dot: 'Pötty',
  ink: 'Tinta',
  vertical: 'Eső',
  horizontal: 'Szél',
  diamond: 'Gyémánt',
}

const EYE_LABELS: Record<EyeShape, string> = {
  square: 'Szögletes',
  rounded: 'Puha',
  circle: 'Kerek',
  leaf: 'Levél',
}

const FRAME_LABELS: Record<FrameShape, string> = {
  none: 'Nincs',
  text: 'Felirat alatta',
  box: 'Keret felirattal',
}

const GRADIENT_LABELS: Record<Gradient, string> = {
  none: 'Egyszínű',
  linear: 'Átmenet sarokból',
  radial: 'Átmenet középről',
}

const LOGO_SIZES = [
  { value: LIMITS.logoMin, label: 'Kicsi' },
  { value: 0.2, label: 'Közepes' },
  { value: LIMITS.logoMax, label: 'Nagy' },
]

const SAMPLE_INK = '#17245c'
const DOT_CROP = '10 10 9 9'
const EYE_CROP = '3 3 9 9'

const presetImages = presets.map((preset) => ({ ...preset, image: sampleUrl(preset.look) }))
const dotImages = DOTS.map((id) => ({
  id,
  image: sampleUrl({ dots: id, ink: SAMPLE_INK }, DOT_CROP),
}))
const eyeImages = EYES.map((id) => ({
  id,
  image: sampleUrl({ eyeFrame: id, eyeBall: id, ink: SAMPLE_INK }, EYE_CROP),
}))

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)] as T

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12
    const a = saturation * Math.min(lightness, 1 - lightness)
    const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

function surprise(): Partial<QrStyle> {
  const hue = Math.random() * 360
  const eye = pick(EYES)
  return {
    dots: pick(DOTS),
    eyeFrame: eye,
    eyeBall: pick([eye, 'circle', 'square'] as const),
    ink: hslToHex(hue, 0.75, 0.24),
    ink2: hslToHex((hue + 50) % 360, 0.75, 0.26),
    gradient: pick(['none', 'linear', 'radial'] as const),
    eyeColor: null,
    paper: Math.random() < 0.4 ? hslToHex((hue + 180) % 360, 0.8, 0.9) : '#ffffff',
  }
}

function Tiles<T extends string>({
  legend,
  name,
  items,
  labels,
  value,
  onPick,
}: {
  legend: string
  name: string
  items: { id: T; image: string }[]
  labels: Record<T, string>
  value: T
  onPick(id: T): void
}) {
  return (
    <fieldset>
      <legend className="pb-2 font-semibold">{legend}</legend>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-5">
        {items.map(({ id, image }) => (
          <label key={id} className="tile">
            <input type="radio" name={name} checked={value === id} onChange={() => onPick(id)} />
            <img src={image} alt="" width={52} height={52} />
            {labels[id]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange(value: string): void
}) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input
        type="color"
        className="h-12 w-16 cursor-pointer rounded-xl border-2 border-line bg-paper p-1"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {label}
    </label>
  )
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange(checked: boolean): void
}) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input
        type="checkbox"
        className="size-6"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  )
}

export function StylePanel({
  style,
  preview,
  onChange,
}: {
  style: QrStyle
  preview: string | null
  onChange(changes: Partial<QrStyle>): void
}) {
  const [logoError, setLogoError] = useState<string | null>(null)
  const [logoText, setLogoText] = useState('')

  const pickLogo = async (file: File) => {
    try {
      const logo = await logoFromFile(file)
      setLogoError(null)
      onChange({ logo })
    } catch (error) {
      if (!(error instanceof LogoError)) throw error
      setLogoError(error.message)
    }
  }

  return (
    <>
      {preview && (
        <div className="pointer-events-none sticky top-3 z-20 -mb-32 size-26 justify-self-end rounded-xl border-2 border-ink bg-paper p-1 lg:hidden">
          <img src={preview} alt="" width={96} height={96} className="size-full object-contain" />
        </div>
      )}
      <fieldset>
        <legend className="pb-2 font-semibold">Kész minták</legend>
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
          {presetImages.map(({ id, label, look, image }) => (
            <button
              key={id}
              type="button"
              className="tile"
              aria-pressed={Object.entries(look).every(
                ([key, value]) => style[key as keyof QrStyle] === value,
              )}
              onClick={() => onChange(look)}
            >
              <img src={image} alt="" width={96} height={96} />
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="button mt-3" onClick={() => onChange(surprise())}>
          <Icon name="shuffle" />
          Lepj meg
        </button>
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="pb-2 font-semibold">Színek</legend>
        <ColorField label="A kód színe" value={style.ink} onChange={(ink) => onChange({ ink })} />
        <select
          className="field"
          aria-label="Színátmenet"
          value={style.gradient}
          onChange={(event) => onChange({ gradient: event.target.value as Gradient })}
        >
          {Object.entries(GRADIENT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {style.gradient !== 'none' && (
          <ColorField
            label="Az átmenet másik színe"
            value={style.ink2}
            onChange={(ink2) => onChange({ ink2 })}
          />
        )}
        <Check
          label="A sarkok más színűek"
          checked={style.eyeColor !== null}
          onChange={(checked) => onChange({ eyeColor: checked ? style.ink : null })}
        />
        {style.eyeColor !== null && (
          <ColorField
            label="A sarkok színe"
            value={style.eyeColor}
            onChange={(eyeColor) => onChange({ eyeColor })}
          />
        )}
        <Check
          label="Átlátszó háttér (csak világos alapra tedd)"
          checked={style.transparent}
          onChange={(transparent) => onChange({ transparent })}
        />
        {!style.transparent && (
          <ColorField
            label="Háttér"
            value={style.paper}
            onChange={(paper) => onChange({ paper })}
          />
        )}
      </fieldset>

      <Tiles
        legend="Pontok"
        name="pontok"
        items={dotImages}
        labels={DOT_LABELS}
        value={style.dots}
        onPick={(dots) => onChange({ dots })}
      />
      <Tiles
        legend="Sarkok kerete"
        name="sarokkeret"
        items={eyeImages}
        labels={EYE_LABELS}
        value={style.eyeFrame}
        onPick={(eyeFrame) => onChange({ eyeFrame })}
      />
      <Tiles
        legend="Sarkok közepe"
        name="sarokkozep"
        items={eyeImages}
        labels={EYE_LABELS}
        value={style.eyeBall}
        onPick={(eyeBall) => onChange({ eyeBall })}
      />

      <fieldset className="grid justify-items-start gap-3">
        <legend className="pb-2 font-semibold">Kép a közepén</legend>
        <div className="flex flex-wrap gap-2">
          <FileButton accept="image/*" onFile={pickLogo}>
            Kép kiválasztása
          </FileButton>
          {style.logo && (
            <button type="button" className="button" onClick={() => onChange({ logo: null })}>
              Levétel
            </button>
          )}
        </div>
        {logoError && <p className="font-semibold text-pen">{logoError}</p>}
        <div className="flex w-full flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <label htmlFor="logo-szoveg">vagy pár betű, emoji</label>
            <input
              id="logo-szoveg"
              className="field max-w-40"
              value={logoText}
              maxLength={12}
              onChange={(event) => setLogoText(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="button"
            disabled={!logoText.trim()}
            onClick={() => onChange({ logo: logoFromText(logoText.trim(), style.ink) })}
          >
            Ez legyen középen
          </button>
        </div>
        {style.logo && (
          <div className="flex flex-wrap gap-2">
            {LOGO_SIZES.map(({ value, label }) => (
              <label key={value} className="chip">
                <input
                  type="radio"
                  name="logomeret"
                  checked={style.logoSize === value}
                  onChange={() => onChange({ logoSize: value })}
                />
                {label}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="pb-2 font-semibold">Keret és felirat</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(FRAME_LABELS).map(([id, label]) => (
            <label key={id} className="chip">
              <input
                type="radio"
                name="keret"
                checked={style.frame === id}
                onChange={() => onChange({ frame: id as FrameShape })}
              />
              {label}
            </label>
          ))}
        </div>
        {style.frame !== 'none' && (
          <input
            className="field"
            aria-label="Felirat"
            value={style.label}
            maxLength={LIMITS.labelLength}
            onChange={(event) => onChange({ label: event.target.value })}
          />
        )}
      </fieldset>
    </>
  )
}
