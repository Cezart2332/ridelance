import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ComponentType,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import { Link } from 'react-router-dom'
import { LuArrowDownRight, LuArrowUpRight, LuCircleAlert, LuCircleCheck, LuInfo, LuMinus, LuSearch, LuTriangleAlert } from 'react-icons/lu'
import { cx, formatNumber } from './format'

export type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
export type Tone = 'accent' | 'pos' | 'warn' | 'neg' | 'neutral'


/* ── Pagină ──────────────────────────────────────────────────────────────── */

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('p-page p-enter', className)}>{children}</div>
}

export function PageHeader({ title, lede, actions }: { title: ReactNode; lede?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="p-head">
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {lede && <p className="p-head__lede">{lede}</p>}
      </div>
      {actions && <div className="p-head__actions">{actions}</div>}
    </header>
  )
}

/* ── Card ────────────────────────────────────────────────────────────────── */

interface CardProps {
  title?: ReactNode
  meta?: ReactNode
  aside?: ReactNode
  icon?: Icon
  flush?: boolean
  variant?: 'muted' | 'dashed'
  children?: ReactNode
  footer?: ReactNode
  className?: string
  id?: string
  style?: CSSProperties
  /** Corpul fără padding: tabele, liste. */
  bare?: boolean
}

export function Card({ title, meta, aside, icon: IconCmp, flush, variant, children, footer, className, id, style, bare }: CardProps) {
  return (
    <section id={id} style={style} className={cx('p-card', flush && 'p-card--flush', variant && `p-card--${variant}`, className)}>
      {(title || aside) && (
        <div className="p-card__head">
          {IconCmp && (
            <span className="p-item__icon p-item__icon--accent" style={{ width: 28, height: 28, borderRadius: 8 }}>
              <IconCmp aria-hidden />
            </span>
          )}
          <div style={{ minWidth: 0 }}>
            {title && <h2 className="p-card__title">{title}</h2>}
            {meta && <div className="p-card__meta">{meta}</div>}
          </div>
          {aside && <div className="p-card__aside">{aside}</div>}
        </div>
      )}
      {children !== undefined && children !== null && children !== false && (bare ? children : <div className="p-card__body">{children}</div>)}
      {footer && <div className="p-card__foot">{footer}</div>}
    </section>
  )
}

/* ── Butoane ─────────────────────────────────────────────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'link' | 'danger' | 'ink'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg' | 'xl'
  icon?: Icon
  iconRight?: Icon
  loading?: boolean
  block?: boolean
  to?: string
  href?: string
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: IconCmp, iconRight: IconRight, loading, block, to, href, className, children, disabled, type, ...rest },
  ref,
) {
  const classes = cx('p-btn', `p-btn--${variant}`, size !== 'md' && `p-btn--${size}`, block && 'p-btn--block', className)
  const inner = (
    <>
      {loading ? <span className="p-spin p-spin--sm" aria-hidden /> : IconCmp && <IconCmp aria-hidden />}
      {children}
      {IconRight && <IconRight aria-hidden />}
    </>
  )
  if (to && !disabled) return <Link to={to} className={classes}>{inner}</Link>
  if (href && !disabled)
    return (
      <a href={href} className={classes} target="_blank" rel="noreferrer">
        {inner}
      </a>
    )
  return (
    <button ref={ref} type={type ?? 'button'} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {inner}
    </button>
  )
})

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: Icon
  label: string
  outline?: boolean
  size?: 'sm' | 'md'
  count?: number
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon: IconCmp, label, outline, size = 'md', count, className, type, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      aria-label={label}
      title={label}
      className={cx('p-icon-btn', outline && 'p-icon-btn--outline', size === 'sm' && 'p-icon-btn--sm', className)}
      {...rest}
    >
      <IconCmp aria-hidden />
      {!!count && <span className="p-icon-btn__dot">{count > 9 ? '9+' : count}</span>}
    </button>
  )
})

/* ── Insigne, stare ──────────────────────────────────────────────────────── */

export function Badge({ tone, icon: IconCmp, children, title }: { tone?: Tone; icon?: Icon; children: ReactNode; title?: string }) {
  return (
    <span className={cx('p-badge', tone && tone !== 'neutral' && `p-badge--${tone}`)} title={title}>
      {IconCmp && <IconCmp aria-hidden />}
      {children}
    </span>
  )
}

export function Status({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('p-status', `p-status--${tone}`)}>
      <span className="p-dot" aria-hidden />
      <span>{children}</span>
    </span>
  )
}

export function Platform({ name }: { name: 'bolt' | 'uber' | string }) {
  const key = name.toLowerCase()
  return <span className={cx('p-platform', (key === 'bolt' || key === 'uber') && `p-platform--${key}`)}>{key === 'bolt' ? 'Bolt' : key === 'uber' ? 'Uber' : name}</span>
}

/* ── Bani ────────────────────────────────────────────────────────────────── */

interface MoneyProps {
  value: number
  unit?: string | null
  decimals?: number
  signed?: boolean
  className?: string
  style?: CSSProperties
}

/** Partea întreagă plină, zecimalele și unitatea mai mici. Citit de screen reader ca un singur număr. */
export function Money({ value, unit = 'lei', decimals = 2, signed, className, style }: MoneyProps) {
  const rounded = Number(value.toFixed(decimals))
  const negative = rounded < 0
  const text = formatNumber(Math.abs(rounded), decimals)
  const [int, dec] = decimals > 0 ? [text.slice(0, -(decimals + 1)), text.slice(-(decimals + 1))] : [text, '']
  const sign = negative ? '−' : signed && rounded > 0 ? '+' : ''
  const full = `${sign}${text}${unit ? ` ${unit}` : ''}`
  return (
    <span className={cx('p-money', className)} style={style}>
      <span className="p-sr">{full}</span>
      <span aria-hidden>
        {sign}
        {int}
        {dec && <span className="p-money__dec">{dec}</span>}
        {unit && <span className="p-money__cur">{unit}</span>}
      </span>
    </span>
  )
}

export function Delta({ value, previous, invert }: { value: number; previous: number | null | undefined; invert?: boolean }) {
  if (previous === null || previous === undefined || previous === 0) return null
  const pct = ((value - previous) / Math.abs(previous)) * 100
  if (!Number.isFinite(pct)) return null
  const flat = Math.abs(pct) < 0.05
  const good = invert ? pct < 0 : pct > 0
  const IconCmp = flat ? LuMinus : pct > 0 ? LuArrowUpRight : LuArrowDownRight
  return (
    <span className={cx('p-delta', flat ? 'p-delta--flat' : good ? 'p-delta--up' : 'p-delta--down')} title="Față de perioada anterioară">
      <IconCmp aria-hidden />
      {formatNumber(Math.abs(pct), 1)}%
    </span>
  )
}

/* ── Bandă de cifre ──────────────────────────────────────────────────────── */

export function Stats({ children, cols }: { children: ReactNode; cols?: number }) {
  return (
    <div className="p-stats" style={{ '--cols': cols } as CSSProperties}>
      {children}
    </div>
  )
}

export function Stat({ label, value, unit, foot, hint }: { label: ReactNode; value: ReactNode; unit?: string; foot?: ReactNode; hint?: string }) {
  return (
    <div className="p-stat" title={hint}>
      <div className="p-stat__label">{label}</div>
      <div className="p-stat__value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {foot && <div className="p-stat__foot">{foot}</div>}
    </div>
  )
}

/* ── Mesaje ──────────────────────────────────────────────────────────────── */

const NOTE_ICON: Record<Tone, Icon> = { accent: LuInfo, neutral: LuInfo, warn: LuTriangleAlert, neg: LuCircleAlert, pos: LuCircleCheck }

export function Note({ tone = 'accent', title, children, actions, icon }: { tone?: Tone; title?: ReactNode; children?: ReactNode; actions?: ReactNode; icon?: Icon }) {
  const IconCmp = icon ?? NOTE_ICON[tone]
  return (
    <div className={cx('p-note', tone !== 'accent' && `p-note--${tone}`)} role={tone === 'neg' ? 'alert' : undefined}>
      <IconCmp aria-hidden />
      <div className="p-note__body">
        {title && <div className="p-note__title">{title}</div>}
        {children && <div className={title ? 'p-muted' : undefined} style={title ? { marginTop: 2, fontSize: 13 } : undefined}>{children}</div>}
      </div>
      {actions && <div className="p-note__actions">{actions}</div>}
    </div>
  )
}

export function Empty({ icon: IconCmp, title, children, action }: { icon?: Icon; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="p-empty">
      {IconCmp && (
        <span className="p-empty__icon">
          <IconCmp aria-hidden />
        </span>
      )}
      <div className="p-empty__title">{title}</div>
      {children && <div className="p-empty__text">{children}</div>}
      {action}
    </div>
  )
}

export function Skeleton({ h = 16, w = '100%', r, style }: { h?: number | string; w?: number | string; r?: number; style?: CSSProperties }) {
  return <span className="p-skel" style={{ height: h, width: w, borderRadius: r, ...style }} aria-hidden />
}

export function Spinner({ size }: { size?: 'sm' | 'lg' }) {
  return <span className={cx('p-spin', size && `p-spin--${size}`)} role="progressbar" aria-label="Se încarcă" />
}

export function Loading({ label }: { label?: string }) {
  return (
    <div className="p-center">
      <div className="p-row" style={{ gap: 10, color: 'var(--ink-3)' }}>
        <Spinner />
        {label && <span className="p-small">{label}</span>}
      </div>
    </div>
  )
}

/* ── Formulare ───────────────────────────────────────────────────────────── */

export function Field({ label, hint, error, children, htmlFor }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string }) {
  const labelId = useId()
  const box = useRef<HTMLDivElement | null>(null)
  // Fără `htmlFor`, eticheta se leagă singură de primul câmp din interior (cititoare de ecran,
  // `getByLabel` în teste), dacă acesta nu are deja un nume propriu.
  useEffect(() => {
    if (htmlFor || !label) return
    const control = box.current?.querySelector<HTMLElement>('input:not([type="hidden"]):not([type="file"]), textarea, select')
    if (!control || control.id || control.hasAttribute('aria-label') || control.hasAttribute('aria-labelledby')) return
    control.setAttribute('aria-labelledby', labelId)
  })
  return (
    <div className="p-field" ref={box}>
      {label && (
        <label className="p-field__label" htmlFor={htmlFor} id={labelId}>
          {label}
        </label>
      )}
      {children}
      {error ? <div className="p-field__error">{error}</div> : hint ? <div className="p-field__hint">{hint}</div> : null}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx('p-input', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx('p-textarea', className)} {...rest} />
})

export function Search({ value, onChange, placeholder, style, label }: { value: string; onChange: (value: string) => void; placeholder?: string; style?: CSSProperties; label?: string }) {
  return (
    <div className="p-search" style={style}>
      <LuSearch aria-hidden />
      <input className="p-input" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label ?? placeholder} />
    </div>
  )
}

export function Check({ checked, onChange, children, disabled }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <label className="p-check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (checked: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="p-switch" title={label}>
      <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden />
    </label>
  )
}

/**
 * Explicație la cerere: un „i" care arată un text scurt la hover sau focus (și la atingere, pe
 * telefon, pentru că atingerea îi dă focus). Nu face nimic la click.
 */
export function Tip({ label, children, size = 15 }: { label: string; children: ReactNode; size?: number }) {
  const id = useId()
  return (
    <span className="p-tip">
      <button type="button" className="p-tip__btn" aria-label={label} aria-describedby={id} style={{ fontSize: size }}>
        <LuInfo aria-hidden />
      </button>
      <span role="tooltip" id={id} className="p-tip__bubble">
        {children}
      </span>
    </span>
  )
}

/* ── Segmente ────────────────────────────────────────────────────────────── */

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: ReadonlyArray<{ value: T; label: ReactNode }>
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="p-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}

/* ── Bară de proporții ───────────────────────────────────────────────────── */

export function Bar({ parts, size }: { parts: Array<{ value: number; color?: string; label?: string }>; size?: 'lg' }) {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0)
  return (
    <div className={cx('p-bar', size === 'lg' && 'p-bar--lg')} role="img" aria-label={parts.map((p) => p.label).filter(Boolean).join(', ')}>
      {total > 0 &&
        parts.map((part, index) => (
          <span key={index} style={{ width: `${(Math.max(0, part.value) / total) * 100}%`, background: part.color }} />
        ))}
    </div>
  )
}

/* ── Taburi ──────────────────────────────────────────────────────────────── */

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
  count?: number
  warn?: boolean
}

/** Taburi locale (stare în pagină). Pentru taburi pe rute, `LinkTabs`. */
export function Tabs<T extends string>({ value, items, onChange, label }: { value: T; items: ReadonlyArray<TabItem<T>>; onChange: (value: T) => void; label: string }) {
  return (
    <div className="p-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.value} type="button" role="tab" aria-selected={item.value === value} onClick={() => onChange(item.value)}>
          {item.label}
          {item.count != null && item.count > 0 && <span className={cx('p-tabs__count', item.warn && 'p-tabs__count--warn')}>{item.count}</span>}
        </button>
      ))}
    </div>
  )
}

/** Taburi care schimbă ruta: fiecare tab e un link, cel activ îl alege pagina. */
export function LinkTabs({ items, label }: { items: ReadonlyArray<{ to: string; label: ReactNode; active: boolean; count?: number; warn?: boolean }>; label: string }) {
  return (
    <nav className="p-tabs" aria-label={label}>
      {items.map((item) => (
        <Link key={item.to} to={item.to} aria-current={item.active ? 'page' : undefined} replace>
          {item.label}
          {item.count != null && item.count > 0 && <span className={cx('p-tabs__count', item.warn && 'p-tabs__count--warn')}>{item.count}</span>}
        </Link>
      ))}
    </nav>
  )
}

/* ── Paginare ────────────────────────────────────────────────────────────── */

/** Pagini numerotate, cu primele, ultimele și vecinele paginii curente; restul devin „…”. */
export function Pagination({ count, page, onChange, label = 'Paginare' }: { count: number; page: number; onChange: (page: number) => void; label?: string }) {
  if (count <= 1) return null
  const shown = new Set([1, count, page - 1, page, page + 1].filter((p) => p >= 1 && p <= count))
  const pages = [...shown].sort((a, b) => a - b)
  const items: Array<number | 'gap'> = []
  pages.forEach((p, index) => {
    if (index > 0 && p - pages[index - 1] > 1) items.push('gap')
    items.push(p)
  })
  return (
    <nav className="p-pager" aria-label={label}>
      <button type="button" aria-label="Pagina anterioară" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹
      </button>
      {items.map((item, index) =>
        item === 'gap' ? (
          <span key={`gap-${index}`} aria-hidden>
            …
          </span>
        ) : (
          <button key={item} type="button" aria-current={item === page ? 'page' : undefined} onClick={() => onChange(item)}>
            {item}
          </button>
        ),
      )}
      <button type="button" aria-label="Pagina următoare" disabled={page >= count} onClick={() => onChange(page + 1)}>
        ›
      </button>
    </nav>
  )
}
