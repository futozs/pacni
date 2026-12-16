export const DOTS = [
  'square',
  'rounded',
  'dot',
  'ink',
  'vertical',
  'horizontal',
  'diamond',
  'leaf',
  'star',
  'heart',
] as const
export const EYES = ['square', 'rounded', 'circle', 'leaf', 'drop'] as const
export const GRADIENTS = ['none', 'linear', 'radial'] as const
export const FRAMES = ['none', 'text', 'top', 'box', 'bubble', 'corners'] as const

export type DotShape = (typeof DOTS)[number]
export type EyeShape = (typeof EYES)[number]
export type Gradient = (typeof GRADIENTS)[number]
export type FrameShape = (typeof FRAMES)[number]

export interface QrStyle {
  dots: DotShape
  eyeFrame: EyeShape
  eyeBall: EyeShape
  ink: string
  ink2: string
  gradient: Gradient
  eyeColor: string | null
  paper: string
  transparent: boolean
  logo: string | null
  logoSize: number
  frame: FrameShape
  label: string
}

export const LIMITS = {
  contrast: 4.5,
  logoMin: 0.15,
  logoMax: 0.25,
  labelLength: 28,
} as const

export const defaultStyle: QrStyle = {
  dots: 'square',
  eyeFrame: 'square',
  eyeBall: 'square',
  ink: '#000000',
  ink2: '#17245c',
  gradient: 'none',
  eyeColor: null,
  paper: '#ffffff',
  transparent: false,
  logo: null,
  logoSize: 0.2,
  frame: 'none',
  label: 'Olvasd be!',
}

export type Look = Pick<
  QrStyle,
  'dots' | 'eyeFrame' | 'eyeBall' | 'ink' | 'ink2' | 'gradient' | 'eyeColor' | 'paper'
>

const look = (changes: Partial<Look>): Look => {
  const { dots, eyeFrame, eyeBall, ink, ink2, gradient, eyeColor, paper } = {
    ...defaultStyle,
    ...changes,
  }
  return { dots, eyeFrame, eyeBall, ink, ink2, gradient, eyeColor, paper }
}

export const presets: { id: string; label: string; look: Look }[] = [
  { id: 'classic', label: 'Sima', look: look({}) },
  {
    id: 'pacni',
    label: 'Pacni',
    look: look({ dots: 'ink', eyeFrame: 'rounded', eyeBall: 'circle', ink: '#17245c' }),
  },
  {
    id: 'dots',
    label: 'Pöttyös',
    look: look({ dots: 'dot', eyeFrame: 'circle', eyeBall: 'circle', ink: '#7a1f3d' }),
  },
  {
    id: 'forest',
    label: 'Erdő',
    look: look({
      dots: 'rounded',
      eyeFrame: 'leaf',
      eyeBall: 'leaf',
      ink: '#14532d',
      ink2: '#3f6212',
      gradient: 'linear',
    }),
  },
  {
    id: 'rain',
    label: 'Eső',
    look: look({
      dots: 'vertical',
      eyeFrame: 'rounded',
      eyeBall: 'rounded',
      ink: '#0c4a6e',
      ink2: '#0f766e',
      gradient: 'linear',
    }),
  },
  {
    id: 'sunset',
    label: 'Naplemente',
    look: look({
      dots: 'horizontal',
      eyeFrame: 'circle',
      eyeBall: 'circle',
      ink: '#9f1239',
      ink2: '#9a3412',
      gradient: 'radial',
    }),
  },
  {
    id: 'diamond',
    label: 'Gyémánt',
    look: look({ dots: 'diamond', eyeFrame: 'square', eyeBall: 'square', ink: '#3b0764' }),
  },
  {
    id: 'heart',
    label: 'Szívecske',
    look: look({
      dots: 'heart',
      eyeFrame: 'rounded',
      eyeBall: 'circle',
      ink: '#9d174d',
      ink2: '#6b21a8',
      gradient: 'linear',
    }),
  },
]

const HEX = /^#[\da-f]{6}$/i
export const isColor = (value: unknown): value is string =>
  typeof value === 'string' && HEX.test(value)

export function luminance(color: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(color.slice(at, at + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(dark: string, light: string): number {
  return (luminance(light) + 0.05) / (luminance(dark) + 0.05)
}

const usedColors = (style: QrStyle) => [
  style.ink,
  ...(style.gradient === 'none' ? [] : [style.ink2]),
  ...(style.eyeColor ? [style.eyeColor] : []),
]

const background = (style: QrStyle) => (style.transparent ? '#ffffff' : style.paper)

export const lowestContrast = (style: QrStyle) =>
  Math.min(...usedColors(style).map((color) => contrast(color, background(style))))

function darken(color: string, against: string): string {
  let channels = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16))
  const hex = () =>
    `#${channels.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`
  while (contrast(hex(), against) < LIMITS.contrast && channels.some((value) => value >= 1)) {
    channels = channels.map((value) => value * 0.92)
  }
  return hex()
}

export function withReadableColors(style: QrStyle): QrStyle {
  if (lowestContrast(style) >= LIMITS.contrast) return style
  const paper = luminance(background(style)) < 0.4 ? '#ffffff' : style.paper
  const fix = (color: string) => darken(color, style.transparent ? '#ffffff' : paper)
  return {
    ...style,
    paper,
    ink: fix(style.ink),
    ink2: fix(style.ink2),
    eyeColor: style.eyeColor && fix(style.eyeColor),
  }
}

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

export function randomLook(random: () => number): Look {
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T
  const hue = random() * 360
  const eye = pick(EYES)
  return {
    dots: pick(DOTS),
    eyeFrame: eye,
    eyeBall: pick([eye, 'circle', 'square'] as const),
    ink: hslToHex(hue, 0.75, 0.24),
    ink2: hslToHex((hue + 50) % 360, 0.75, 0.24),
    gradient: pick(GRADIENTS),
    eyeColor: null,
    paper: random() < 0.4 ? hslToHex((hue + 180) % 360, 0.8, 0.93) : '#ffffff',
  }
}

const LOGO = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/
const MAX_LOGO_LENGTH = 400_000

export const isLogo = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_LOGO_LENGTH && LOGO.test(value)

export function parseStyle(value: unknown): QrStyle {
  const source = (typeof value === 'object' && value ? value : {}) as Record<string, unknown>
  const pick = <T extends string>(key: keyof QrStyle, allowed: readonly T[], fallback: T): T =>
    allowed.includes(source[key] as T) ? (source[key] as T) : fallback
  const color = (key: keyof QrStyle, fallback: string) => {
    const candidate = source[key]
    return isColor(candidate) ? candidate.toLowerCase() : fallback
  }
  const size = Number(source.logoSize)
  return {
    dots: pick('dots', DOTS, defaultStyle.dots),
    eyeFrame: pick('eyeFrame', EYES, defaultStyle.eyeFrame),
    eyeBall: pick('eyeBall', EYES, defaultStyle.eyeBall),
    ink: color('ink', defaultStyle.ink),
    ink2: color('ink2', defaultStyle.ink2),
    gradient: pick('gradient', GRADIENTS, defaultStyle.gradient),
    eyeColor: isColor(source.eyeColor) ? source.eyeColor.toLowerCase() : null,
    paper: color('paper', defaultStyle.paper),
    transparent: source.transparent === true,
    logo: isLogo(source.logo) ? source.logo : null,
    logoSize: size >= LIMITS.logoMin && size <= LIMITS.logoMax ? size : defaultStyle.logoSize,
    frame: pick('frame', FRAMES, defaultStyle.frame),
    label:
      typeof source.label === 'string'
        ? source.label.slice(0, LIMITS.labelLength)
        : defaultStyle.label,
  }
}

export const plainStyle = (style: QrStyle): QrStyle => ({
  ...defaultStyle,
  frame: style.frame,
  label: style.label,
})
