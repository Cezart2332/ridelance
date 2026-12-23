import type { CompanyPageStyle, CompanyPageTheme } from '../../../services/company.service'
import { contrastRatio, readableOn, themeVars, toHex, toRgb } from '../companyTheme'

/**
 * Stilul site-ului unei firme, în afara culorilor: fonturi, colțuri, butoane, spații, bara de sus.
 *
 * Fiecare alegere e o cheie dintr-o listă, nu o valoare liberă: „Colțuri rotunjite” e o decizie pe
 * care o ia oricine, „border-radius: 13px” nu. O cheie necunoscută (salvată de o versiune mai nouă)
 * cade pe prima variantă.
 */

interface Option {
  id: string
  label: string
}

export interface FontOption extends Option {
  display: string
  body: string
  weight: number
  tracking: string
  /** Fonturile înguste cer titluri mai mari, cele late mai mici. */
  scale: number
}

const GEIST = "'Geist Variable', sans-serif"

export const FONTS: FontOption[] = [
  { id: 'expresiv', label: 'Expresiv', display: "'Bricolage Grotesque Variable', sans-serif", body: GEIST, weight: 800, tracking: '-0.04em', scale: 1 },
  { id: 'modern', label: 'Modern', display: GEIST, body: GEIST, weight: 650, tracking: '-0.045em', scale: 0.98 },
  { id: 'elegant', label: 'Elegant', display: "'Playfair Display Variable', serif", body: GEIST, weight: 600, tracking: '-0.02em', scale: 1.04 },
  { id: 'editorial', label: 'Editorial', display: "'Fraunces Variable', serif", body: GEIST, weight: 500, tracking: '-0.03em', scale: 1.05 },
  { id: 'sport', label: 'Sport', display: "'Oswald Variable', sans-serif", body: GEIST, weight: 650, tracking: '0', scale: 1.12 },
  { id: 'prietenos', label: 'Prietenos', display: "'Nunito Variable', sans-serif", body: "'Nunito Variable', sans-serif", weight: 900, tracking: '-0.025em', scale: 0.98 },
  { id: 'tehnic', label: 'Tehnic', display: "'Space Grotesk Variable', sans-serif", body: "'Space Grotesk Variable', sans-serif", weight: 650, tracking: '-0.045em', scale: 1 },
  { id: 'puternic', label: 'Puternic', display: "'Archivo Variable', sans-serif", body: "'Archivo Variable', sans-serif", weight: 900, tracking: '-0.02em', scale: 1.02 },
  { id: 'mono', label: 'Mono', display: "'JetBrains Mono Variable', monospace", body: GEIST, weight: 700, tracking: '-0.06em', scale: 0.84 },
]

export const CORNERS: (Option & { radius: number })[] = [
  { id: 'rotunjit', label: 'Rotunjite', radius: 21 },
  { id: 'drept', label: 'Drepte', radius: 0 },
  { id: 'discret', label: 'Discrete', radius: 8 },
  { id: 'moale', label: 'Moi', radius: 34 },
]

export const BUTTONS: Option[] = [
  { id: 'colt', label: 'Ca la colțuri' },
  { id: 'pastila', label: 'Pastilă' },
  { id: 'contur', label: 'Contur' },
  { id: 'linie', label: 'Subliniat' },
]

export const CARDS: Option[] = [
  { id: 'contur', label: 'Contur' },
  { id: 'umbra', label: 'Umbră' },
  { id: 'plin', label: 'Plin' },
  { id: 'linie', label: 'Linie' },
]

export const SPACING: (Option & { gap: number })[] = [
  { id: 'normal', label: 'Normal', gap: 1 },
  { id: 'compact', label: 'Compact', gap: 0.62 },
  { id: 'aerisit', label: 'Aerisit', gap: 1.5 },
]

export const WIDTHS: (Option & { width: number })[] = [
  { id: 'lat', label: 'Lată', width: 1376 },
  { id: 'normal', label: 'Medie', width: 1120 },
  { id: 'ingust', label: 'Îngustă', width: 820 },
]

export const TITLES: Option[] = [
  { id: 'simplu', label: 'Simple' },
  { id: 'majuscule', label: 'Majuscule' },
  { id: 'bara', label: 'Cu bară' },
  { id: 'marcat', label: 'Marcate' },
]

export const ALIGNS: Option[] = [
  { id: 'stanga', label: 'Stânga' },
  { id: 'centru', label: 'Centru' },
]

export const NAVS: Option[] = [
  { id: 'bara', label: 'Bară' },
  { id: 'plutitor', label: 'Plutitoare' },
  { id: 'centrat', label: 'Centrată' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'minimal', label: 'Fără meniu' },
]

export const PATTERNS: Option[] = [
  { id: 'fara', label: 'Simplu' },
  { id: 'puncte', label: 'Puncte' },
  { id: 'grila', label: 'Grilă' },
  { id: 'degrade', label: 'Degrade' },
]

/** Fundalul benzii în care stă un bloc. */
export const TONES: Option[] = [
  { id: 'fara', label: 'Pagina' },
  { id: 'suprafata', label: 'Discret' },
  { id: 'accent', label: 'Accent' },
  { id: 'contrast', label: 'Contrast' },
]

const LISTS: Record<keyof CompanyPageStyle, Option[]> = {
  font: FONTS,
  corners: CORNERS,
  buttons: BUTTONS,
  cards: CARDS,
  spacing: SPACING,
  width: WIDTHS,
  titles: TITLES,
  align: ALIGNS,
  nav: NAVS,
  pattern: PATTERNS,
}

const known = (options: Option[], id: string | undefined): string => (options.some((option) => option.id === id) ? id! : options[0].id)

export function normalizeStyle(style: Partial<CompanyPageStyle> | null | undefined): CompanyPageStyle {
  return Object.fromEntries(
    Object.entries(LISTS).map(([key, options]) => [key, known(options, style?.[key as keyof CompanyPageStyle])]),
  ) as unknown as CompanyPageStyle
}

const pick = <T extends Option>(options: T[], id: string): T => options.find((option) => option.id === id) ?? options[0]

export const fontOption = (id: string): FontOption => pick(FONTS, id)

/** Partea de stil care se exprimă în numere; restul sunt atribute `data-*` citite de CSS. */
export function styleVars(style: CompanyPageStyle): Record<string, string> {
  const font = fontOption(style.font)
  const radius = pick(CORNERS, style.corners).radius
  return {
    '--cs-display': font.display,
    '--cs-body': font.body,
    '--cs-title-weight': String(font.weight),
    '--cs-title-tracking': font.tracking,
    '--cs-title-scale': String(font.scale),
    '--cs-r': `${radius}px`,
    '--cs-r-sm': `${Math.round(radius * 0.66)}px`,
    '--cs-btn-r': style.buttons === 'pastila' ? '999px' : `${Math.round(radius * 0.66)}px`,
    '--cs-gap': String(pick(SPACING, style.spacing).gap),
    '--cs-width': `${pick(WIDTHS, style.width).width}px`,
  }
}

function mix(from: string, to: string, amount: number): string {
  const a = toRgb(from)
  const b = toRgb(to)
  const channel = (x: number, y: number) => Math.round(x + (y - x) * amount)
  return toHex({ r: channel(a.r, b.r), g: channel(a.g, b.g), b: channel(a.b, b.b) })
}

/** Aceleași variabile de culoare, recalculate pentru banda unui bloc: conținutul nu știe pe ce fundal stă. */
export function toneTheme(theme: CompanyPageTheme, tone: string): CompanyPageTheme {
  if (tone === 'suprafata') {
    return { ...theme, background: theme.surface, surface: theme.background }
  }
  if (tone === 'accent') {
    const ink = readableOn(theme.accent)
    return { ...theme, background: theme.accent, surface: mix(theme.accent, ink, 0.1), text: ink, accent: ink, buttonText: theme.accent }
  }
  if (tone === 'contrast') {
    const background = theme.text
    const readable = contrastRatio(theme.accent, background) >= 2.6
    return {
      ...theme,
      background,
      surface: mix(background, theme.background, 0.09),
      text: theme.background,
      accent: readable ? theme.accent : theme.background,
      buttonText: readable ? theme.buttonText : background,
    }
  }
  return theme
}

export const toneVars = (theme: CompanyPageTheme, tone: string): Record<string, string> =>
  tone === 'fara' ? {} : themeVars(toneTheme(theme, tone))
