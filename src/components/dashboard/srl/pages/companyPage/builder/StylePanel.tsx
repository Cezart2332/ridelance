import type { CSSProperties, ReactNode } from 'react'
import { LuShuffle } from 'react-icons/lu'

import type { CompanyPageStyle, CompanyPageTheme } from '../../../../../../services/company.service'
import { contrastRatio, isHex } from '../../../../../company/companyTheme'
import { ALIGNS, BUTTONS, CARDS, CORNERS, fontOption, FONTS, NAVS, PATTERNS, SPACING, TITLES, WIDTHS } from '../../../../../company/site/style'
import { PALETTES, TEMPLATES } from '../../../../../company/site/templates'
import { Button, cx } from '../../../../pfa-ui'
import { ColorField } from '../ColorField'

/** Cum arată site-ul: un stil întreg dintr-o apăsare, apoi fiecare alegere pe rând. */
interface StylePanelProps {
  style: CompanyPageStyle
  theme: CompanyPageTheme
  onChange: (next: { style?: CompanyPageStyle; theme?: CompanyPageTheme }, field?: string) => void
}

/** Sub raportul ăsta, textul devine greu de citit (pragul AA din WCAG pentru text normal). */
const MIN_CONTRAST = 4.5

const COLORS: { key: Exclude<keyof CompanyPageTheme, 'heroOverlayOpacity'>; label: string; on?: 'background' | 'accent'; warning?: string }[] = [
  { key: 'accent', label: 'Accent', on: 'background', warning: 'Accentul se citește greu pe fundal.' },
  { key: 'background', label: 'Fundal' },
  { key: 'text', label: 'Text', on: 'background', warning: 'Textul se citește greu pe fundal.' },
  { key: 'surface', label: 'Carduri' },
  { key: 'buttonText', label: 'Text pe butoane', on: 'accent', warning: 'Textul se citește greu pe butoane.' },
  { key: 'heroOverlay', label: 'Umbra peste fotografie' },
]

const sameTheme = (a: CompanyPageTheme, b: CompanyPageTheme) => a.accent === b.accent && a.background === b.background && a.surface === b.surface && a.text === b.text
const sameStyle = (a: CompanyPageStyle, b: CompanyPageStyle) => (Object.keys(a) as (keyof CompanyPageStyle)[]).every((key) => a[key] === b[key])

const anyOf = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]

export function StylePanel({ style, theme, onChange }: StylePanelProps) {
  const set = (key: keyof CompanyPageStyle) => (value: string) => onChange({ style: { ...style, [key]: value } })

  const shuffle = () =>
    onChange({
      theme: anyOf(PALETTES.filter((entry) => !sameTheme(entry.theme, theme))).theme,
      style: {
        ...style,
        font: anyOf(FONTS).id,
        corners: anyOf(CORNERS).id,
        buttons: anyOf(BUTTONS).id,
        cards: anyOf(CARDS).id,
        titles: anyOf(TITLES).id,
        pattern: anyOf(PATTERNS).id,
      },
    })

  return (
    <div className="p-stack" style={{ gap: 26 }}>
      <Group label="Stiluri" action={<Button size="sm" icon={LuShuffle} onClick={shuffle}>Amestecă</Button>}>
        <div className="p-sb-styles">
          {TEMPLATES.map((entry) => (
            <StyleCard key={entry.id} label={entry.label} style={entry.style} theme={entry.theme} on={sameStyle(entry.style, style) && sameTheme(entry.theme, theme)} onPick={() => onChange({ style: entry.style, theme: entry.theme })} />
          ))}
        </div>
      </Group>

      <Group label="Culori">
        <div className="p-sb-palettes">
          {PALETTES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={cx('p-sb-palette', sameTheme(entry.theme, theme) && 'is-on')}
              aria-pressed={sameTheme(entry.theme, theme)}
              aria-label={entry.label}
              title={entry.label}
              onClick={() => onChange({ theme: entry.theme })}
            >
              <i style={{ background: entry.theme.background }} />
              <i style={{ background: entry.theme.accent }} />
              <i style={{ background: entry.theme.text }} />
            </button>
          ))}
        </div>
        <details className="p-sb-more">
          <summary>Culorile mele</summary>
          <div className="p-stack" style={{ gap: 14 }}>
            {COLORS.map(({ key, label, on, warning }) => (
              <ColorField
                key={key}
                label={label}
                value={theme[key]}
                onChange={(value) => onChange({ theme: { ...theme, [key]: value } }, `color.${key}`)}
                warning={on && isHex(theme[key]) && isHex(theme[on]) && contrastRatio(theme[key], theme[on]) < MIN_CONTRAST ? warning : null}
              />
            ))}
            <div className="p-cprange">
              <label htmlFor="cp-overlay">Cât de tare umbrește: {theme.heroOverlayOpacity}%</label>
              <input id="cp-overlay" type="range" min={0} max={90} value={theme.heroOverlayOpacity} onChange={(event) => onChange({ theme: { ...theme, heroOverlayOpacity: Number(event.target.value) } }, 'overlay')} />
            </div>
          </div>
        </details>
      </Group>

      <Group label="Font">
        <div className="p-sb-fonts" role="group" aria-label="Font">
          {FONTS.map((font) => (
            <button key={font.id} type="button" className={cx('p-sb-font', style.font === font.id && 'is-on')} aria-pressed={style.font === font.id} onClick={() => set('font')(font.id)}>
              <span style={{ fontFamily: font.display, fontWeight: font.weight, letterSpacing: font.tracking }}>Ag</span>
              {font.label}
            </button>
          ))}
        </div>
      </Group>

      <Choice label="Bara de sus" options={NAVS} value={style.nav} onChange={set('nav')} />
      <Choice label="Colțuri" options={CORNERS} value={style.corners} onChange={set('corners')} />
      <Choice label="Butoane" options={BUTTONS} value={style.buttons} onChange={set('buttons')} />
      <Choice label="Carduri" options={CARDS} value={style.cards} onChange={set('cards')} />
      <Choice label="Titluri" options={TITLES} value={style.titles} onChange={set('titles')} />
      <Choice label="Aliniere" options={ALIGNS} value={style.align} onChange={set('align')} />
      <Choice label="Spații" options={SPACING} value={style.spacing} onChange={set('spacing')} />
      <Choice label="Lățimea paginii" options={WIDTHS} value={style.width} onChange={set('width')} />
      <Choice label="Fundalul paginii" options={PATTERNS} value={style.pattern} onChange={set('pattern')} />
    </div>
  )
}

function StyleCard({ label, style, theme, on, onPick }: { label: string; style: CompanyPageStyle; theme: CompanyPageTheme; on: boolean; onPick: () => void }) {
  const font = fontOption(style.font)
  const radius = CORNERS.find((entry) => entry.id === style.corners)!.radius / 3
  const css: CSSProperties = { background: theme.background, color: theme.text }
  return (
    <button type="button" className={cx('p-sb-style', on && 'is-on')} aria-pressed={on} onClick={onPick}>
      <span className="p-sb-style__sample" style={css}>
        <b style={{ fontFamily: font.display, fontWeight: font.weight, letterSpacing: font.tracking, textTransform: style.titles === 'majuscule' ? 'uppercase' : undefined }}>Aa</b>
        <i style={{ background: theme.accent, borderRadius: style.buttons === 'pastila' ? 99 : radius }} />
      </span>
      {label}
    </button>
  )
}

export function Choice({ label, options, value, onChange }: { label: string; options: readonly { id: string; label: string }[]; value: string; onChange: (value: string) => void }) {
  return (
    <Group label={label}>
      <div className="p-sb-chips" role="group" aria-label={label}>
        {options.map((option) => (
          <button key={option.id} type="button" className={cx('p-chip-btn', option.id === value && 'is-on')} aria-pressed={option.id === value} onClick={() => onChange(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
    </Group>
  )
}

function Group({ label, action, children }: { label: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="p-row p-row--between" style={{ marginBottom: 9 }}>
        <h3 className="p-sb-label">{label}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}
