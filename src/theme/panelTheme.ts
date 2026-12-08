/**
 * Tema panourilor de lucru (Admin și Contabil), în stilul shadcn/ui: paleta zinc, borduri de 1px în
 * loc de umbre, densitate mare. Întunecată implicit, cu varianta deschisă la un clic.
 *
 * Culorile stau o singură dată aici. Componentele le citesc din variabilele CSS `--rl-*` puse de
 * `PanelThemeProvider` pe `:root` cât timp panoul e deschis.
 */
export type PanelMode = 'dark' | 'light'

export interface PanelTokens {
  bg: string
  sidebar: string
  card: string
  cardAlt: string
  input: string
  hover: string
  muted: string
  border: string
  borderStrong: string
  fg: string
  fgSoft: string
  textMuted: string
  textSubtle: string
  primary: string
  primaryFg: string
  primaryHover: string
  ring: string
  brand: string
  green: Tone
  yellow: Tone
  red: Tone
  blue: Tone
  gray: Tone
}

export interface Tone {
  bg: string
  border: string
  text: string
  dot: string
}

export const PANEL_TOKENS: Record<PanelMode, PanelTokens> = {
  // Aceleași culori ca kitul `pfa-ui` (`.p-root`): adminul și contabilul arată ca dashboardul PFA.
  dark: {
    bg: '#09090b',
    sidebar: '#111114',
    card: '#111114',
    cardAlt: '#17171b',
    input: '#111114',
    hover: '#17171b',
    muted: '#202026',
    border: '#24242a',
    borderStrong: '#3a3a42',
    fg: '#f4f4f5',
    fgSoft: '#e4e4e7',
    textMuted: '#a1a1aa',
    textSubtle: '#6e6e78',
    primary: '#5ccbf5',
    primaryFg: '#04202b',
    primaryHover: '#8adaf8',
    ring: '#5ccbf5',
    brand: '#5CCBF5',
    green: { bg: 'rgba(34,197,94,0.12)', border: 'rgba(74,222,128,0.35)', text: '#4ade80', dot: '#22c55e' },
    yellow: { bg: 'rgba(245,158,11,0.12)', border: 'rgba(251,191,36,0.35)', text: '#fbbf24', dot: '#f59e0b' },
    red: { bg: 'rgba(239,68,68,0.12)', border: 'rgba(248,113,113,0.35)', text: '#f87171', dot: '#ef4444' },
    blue: { bg: 'rgba(92,203,245,0.1)', border: 'rgba(92,203,245,0.35)', text: '#5ccbf5', dot: '#5CCBF5' },
    gray: { bg: '#17171b', border: '#3a3a42', text: '#a1a1aa', dot: '#6e6e78' },
  },
  light: {
    bg: '#f6f8fa',
    sidebar: '#ffffff',
    card: '#ffffff',
    cardAlt: '#f3f6f9',
    input: '#ffffff',
    hover: '#f3f6f9',
    muted: '#eaeff4',
    border: '#e4e9ef',
    borderStrong: '#cfd7e1',
    fg: '#0e1726',
    fgSoft: '#1f2a3a',
    textMuted: '#4a5567',
    textSubtle: '#8792a4',
    primary: '#5ccbf5',
    primaryFg: '#062634',
    primaryHover: '#3fb9e6',
    ring: '#0e7fa8',
    brand: '#5CCBF5',
    green: { bg: '#ecfdf3', border: '#abefc6', text: '#067647', dot: '#17b26a' },
    yellow: { bg: '#fff8eb', border: '#fedf89', text: '#b54708', dot: '#f79009' },
    red: { bg: '#fef3f2', border: '#fecdca', text: '#b42318', dot: '#f04438' },
    blue: { bg: 'rgba(14,127,168,0.08)', border: 'rgba(14,127,168,0.25)', text: '#0e7fa8', dot: '#5CCBF5' },
    gray: { bg: '#f3f6f9', border: '#e4e9ef', text: '#4a5567', dot: '#8792a4' },
  },
}

const kebab = (key: string) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** Variabilele `--rl-*` ale unui mod: culorile de bază și cele cinci tonuri (`--rl-green-text` …). */
export function panelCssVars(mode: PanelMode): Record<string, string> {
  const tokens = PANEL_TOKENS[mode]
  const vars: Record<string, string> = {}
  for (const [key, value] of Object.entries(tokens)) {
    if (typeof value === 'string') {
      vars[`--rl-${kebab(key)}`] = value
    } else {
      for (const [part, color] of Object.entries(value as Tone)) vars[`--rl-${key}-${part}`] = color
    }
  }
  // Panoul nu folosește umbre: bordurile despart suprafețele.
  vars['--rl-shadow'] = 'none'
  vars['--rl-input-radius'] = '7px'
  return vars
}
