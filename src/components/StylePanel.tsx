'use client'

import { Shuffle, X } from 'lucide-react'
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
  randomLook,
} from '@/core/style'
import { sampleUrl } from '@/lib/code'
import { LogoError, logoFromFile, logoFromText } from '@/lib/logo'
import { templateStore } from '@/lib/stores'
import { FileButton } from './FileButton'
import { Fold } from './Fold'

const DOT_LABELS: Record<DotShape, string> = {
  square: 'Kocka',
  rounded: 'Kerekített',
  dot: 'Pötty',
  ink: 'Tinta',
  vertical: 'Eső',
  horizontal: 'Szél',
  diamond: 'Gyémánt',
  leaf: 'Levél',
  star: 'Csillag',
  heart: 'Szív',
}

const EYE_LABELS: Record<EyeShape, string> = {
  square: 'Szögletes',
  rounded: 'Kerekített',
  circle: 'Kör',
  leaf: 'Levél',
  drop: 'Csepp',
}

const FRAME_LABELS: Record<FrameShape, string> = {
  none: 'Nincs',
  text: 'Felirat alul',
  top: 'Felirat felül',
  box: 'Doboz',
  bubble: 'Buborék',
  corners: 'Sarkok',
}

const GRADIENT_LABELS: Record<Gradient, string> = {
  none: 'Egyszínű',
  linear: 'Átlós átmenet',
  radial: 'Körkörös átmenet',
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
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="color"
        className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-paper p-1"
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
    <label className="check">
      <input
        type="checkbox"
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
  const templates = templateStore.useItems()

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

  const matches = (look: Partial<QrStyle>) =>
    Object.entries(look).every(([key, value]) => style[key as keyof QrStyle] === value)

  const saveTemplate = () =>
    templateStore.update((current) => {
      const used = new Set(current.map(({ name }) => name))
      let number = 1
      while (used.has(`Saját ${number}`)) number++
      return [...current, { id: crypto.randomUUID(), name: `Saját ${number}`, style }]
    })

  return (
    <>
      <div className="sticky top-0 z-20 -mx-4 flex min-h-20 items-center justify-between bg-paper px-4 lg:static lg:mx-0 lg:min-h-0 lg:px-0">
        <h2 className="heading mb-0">Stílus</h2>
        {preview && (
          <img
            src={preview}
            alt=""
            width={72}
            height={72}
            className="size-18 object-contain lg:hidden"
          />
        )}
      </div>
      <fieldset>
        <legend className="sr-only">Kész stílusok</legend>
        <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
          {presetImages.map(({ id, label, look, image }) => (
            <button
              key={id}
              type="button"
              className="tile"
              aria-pressed={matches(look)}
              onClick={() => onChange(look)}
            >
              <img src={image} alt="" width={80} height={80} />
              {label}
            </button>
          ))}
          {templates.map((template) => (
            <div key={template.id} className="relative grid">
              <button
                type="button"
                className="tile"
                aria-pressed={matches(template.style)}
                onClick={() => onChange(template.style)}
              >
                <img src={sampleUrl(template.style)} alt="" width={80} height={80} />
                {template.name}
              </button>
              <button
                type="button"
                className="icon-button absolute top-0 right-0"
                aria-label={`${template.name}: törlés`}
                onClick={() =>
                  templateStore.update((current) => current.filter(({ id }) => id !== template.id))
                }
              >
                <X aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="button"
            onClick={() => onChange(randomLook(Math.random))}
          >
            <Shuffle aria-hidden="true" />
            Véletlen
          </button>
          <button type="button" className="button" onClick={saveTemplate}>
            Stílus mentése
          </button>
        </div>
      </fieldset>

      <div>
        <Fold title="Színek" group="stilus">
          <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            <ColorField label="QR-kód" value={style.ink} onChange={(ink) => onChange({ ink })} />
            {!style.transparent && (
              <ColorField
                label="Háttér"
                value={style.paper}
                onChange={(paper) => onChange({ paper })}
              />
            )}
            {style.gradient !== 'none' && (
              <ColorField
                label="Átmenet"
                value={style.ink2}
                onChange={(ink2) => onChange({ ink2 })}
              />
            )}
            {style.eyeColor !== null && (
              <ColorField
                label="Sarkok"
                value={style.eyeColor}
                onChange={(eyeColor) => onChange({ eyeColor })}
              />
            )}
          </div>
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
          <div>
            <Check
              label="Külön szín a sarkoknak"
              checked={style.eyeColor !== null}
              onChange={(checked) => onChange({ eyeColor: checked ? style.ink : null })}
            />
            <Check
              label="Átlátszó háttér"
              checked={style.transparent}
              onChange={(transparent) => onChange({ transparent })}
            />
          </div>
        </Fold>

        <Fold title="Forma" group="stilus">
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
        </Fold>

        <Fold title="Logó" group="stilus">
          <div className="flex flex-wrap gap-2">
            <FileButton accept="image/*" onFile={pickLogo}>
              Kép feltöltése
            </FileButton>
            {style.logo && (
              <button type="button" className="button" onClick={() => onChange({ logo: null })}>
                Logó törlése
              </button>
            )}
          </div>
          {logoError && <p className="font-semibold text-pen">{logoError}</p>}
          <div className="grid gap-1.5">
            <label htmlFor="logo-szoveg" className="font-semibold">
              Betű vagy emoji
            </label>
            <div className="flex gap-2">
              <input
                id="logo-szoveg"
                className="field max-w-40"
                value={logoText}
                maxLength={12}
                onChange={(event) => setLogoText(event.target.value)}
              />
              <button
                type="button"
                className="button"
                disabled={!logoText.trim()}
                onClick={() => onChange({ logo: logoFromText(logoText.trim(), style.ink) })}
              >
                Beillesztés
              </button>
            </div>
          </div>
          {style.logo && (
            <fieldset className="flex flex-wrap gap-2">
              <legend className="pb-1.5 font-semibold">Logó mérete</legend>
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
            </fieldset>
          )}
        </Fold>

        <Fold title="Keret és felirat" group="stilus">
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
            <div className="grid gap-1.5">
              <label htmlFor="felirat" className="font-semibold">
                Felirat
              </label>
              <input
                id="felirat"
                className="field"
                value={style.label}
                maxLength={LIMITS.labelLength}
                onChange={(event) => onChange({ label: event.target.value })}
              />
            </div>
          )}
        </Fold>
      </div>
    </>
  )
}
