import { useId, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { LuArrowLeft, LuChevronLeft, LuChevronRight, LuEllipsis } from 'react-icons/lu'

import { IconButton, MenuItem, Popover, Search, Sheet, cx } from '../dashboard/pfa-ui'
import { PAGE_SIZES, type Pager, type PanelTone } from './panelUtils'

// ─── Titlu și cifre ──────────────────────────────────────────────────────────────────────────

export function PageHeading({ title, status, actions }: { title: ReactNode; status?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="p-pn-head">
      <div className="p-pn-head__title">
        <h1>{title}</h1>
        {status}
      </div>
      {actions && <div className="p-pn-head__actions">{actions}</div>}
    </header>
  )
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="p-pn-stats">{children}</div>
}

/** O cifră cu eticheta ei; cu `onClick` devine filtru. */
export function StatCard({ label, value, toneName, active, onClick }: { label: string; value: ReactNode; toneName?: PanelTone; active?: boolean; onClick?: () => void }) {
  const content = (
    <>
      <span className="p-pn-stat__label">{label}</span>
      <span className="p-pn-stat__value" data-tone={toneName && toneName !== 'gray' ? toneName : undefined}>
        {value}
      </span>
    </>
  )
  const className = cx('p-pn-stat', active && 'is-active', onClick && 'p-pn-stat--click')
  return onClick ? (
    <button type="button" className={className} onClick={onClick} aria-pressed={active}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  )
}

// ─── Panoul cu tabel ─────────────────────────────────────────────────────────────────────────

export function DataPanel({ toolbar, children, footer }: { toolbar?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="p-pn-data">
      {toolbar && <div className="p-pn-data__toolbar">{toolbar}</div>}
      {children}
      {footer && <div className="p-pn-data__foot">{footer}</div>}
    </div>
  )
}

export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label?: string }) {
  return (
    <div className="p-pn-search">
      <Search value={value} onChange={onChange} placeholder={placeholder} label={label} />
    </div>
  )
}

export interface FilterTab<T extends string> {
  value: T
  label: string
  count?: number
  toneName?: PanelTone
}

/** Filtrele de deasupra tabelului, cu numărul de rânduri din fiecare. */
export function FilterTabs<T extends string>({ items, value, onChange, label = 'Filtru' }: { items: FilterTab<T>[]; value: T; onChange: (value: T) => void; label?: string }) {
  return (
    <div role="group" aria-label={label} className="p-pn-filters">
      {items.map((item) => {
        const selected = item.value === value
        return (
          <button
            type="button"
            key={item.value}
            className={cx('p-pn-filter', selected && 'is-active')}
            aria-label={item.count === undefined ? item.label : `${item.label} (${item.count})`}
            aria-pressed={selected}
            onClick={() => onChange(item.value)}
          >
            {item.toneName && <span className="p-pn-dot" data-tone={item.toneName} />}
            {item.label}
            {item.count !== undefined && <span className="p-pn-filter__count">{item.count}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Insignă: bulină și un cuvânt, pe tonul stării. */
export function Badge({ toneName = 'gray', children, title }: { toneName?: PanelTone; children: ReactNode; title?: string }) {
  return (
    <span className="p-pn-badge" data-tone={toneName} title={title}>
      <span className="p-pn-dot" data-tone={toneName} />
      {children}
    </span>
  )
}

export function Initials({ name, size = 28 }: { name: string; size?: number }) {
  const letters = name
    .replace(/\bPFA\b/gi, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
  return (
    <span aria-hidden className="p-pn-initials" style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {letters || '?'}
    </span>
  )
}

/** Celula cu numele: inițiale, numele și o linie scurtă (CUI · email). */
export function PersonCell({ name, meta }: { name: string; meta?: ReactNode }) {
  return (
    <div className="p-pn-person">
      <Initials name={name} />
      <div style={{ minWidth: 0 }}>
        <div className="p-pn-person__name">{name}</div>
        {meta && <div className="p-pn-person__meta">{meta}</div>}
      </div>
    </div>
  )
}

export interface RowAction {
  label: string
  onClick: () => void
  danger?: boolean
  disabled?: boolean
}

/** Butonul „•••” de la capătul rândului, cu acțiunile lui. */
export function RowActions({ actions, label = 'Acțiuni' }: { actions: RowAction[]; label?: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const open = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation()
    setAnchor(event.currentTarget)
  }
  return (
    <>
      <IconButton
        size="sm"
        icon={LuEllipsis}
        label={label}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={open}
        onKeyDown={(event) => event.stopPropagation()}
      />
      <Popover anchor={anchor} onClose={() => setAnchor(null)} width={200} label={label}>
        <div role="menu" onClick={(event) => event.stopPropagation()}>
          {actions.map((action) =>
            action.disabled ? (
              <div key={action.label} className="p-pn-menu-disabled">
                {action.label}
              </div>
            ) : (
              <MenuItem
                key={action.label}
                danger={action.danger}
                onClick={() => {
                  setAnchor(null)
                  action.onClick()
                }}
              >
                {action.label}
              </MenuItem>
            ),
          )}
        </div>
      </Popover>
    </>
  )
}

// ─── Paginare ────────────────────────────────────────────────────────────────────────────────

function pageNumbers(page: number, pages: number): (number | null)[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, index) => index)
  const around = [page - 1, page, page + 1].filter((index) => index > 0 && index < pages - 1)
  const list: (number | null)[] = [0]
  if (around[0] > 1) list.push(null)
  list.push(...around)
  if (around[around.length - 1] < pages - 2) list.push(null)
  list.push(pages - 1)
  return list
}

export function TablePager({ pager, label = 'rânduri' }: { pager: Pager; label?: string }) {
  const sizeId = useId()
  if (pager.total === 0) return null
  const from = pager.page * pager.size + 1
  const to = Math.min(pager.total, from + pager.size - 1)
  return (
    <>
      <div className="p-row" style={{ gap: 8 }}>
        <label htmlFor={sizeId} className="p-pn-pager__label">
          Rânduri pe pagină
        </label>
        <select
          id={sizeId}
          className="p-pn-pager__size"
          aria-label="Rânduri pe pagină"
          value={pager.size}
          onChange={(event) => pager.setSize(Number(event.target.value))}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>
      <nav aria-label="Paginare" className="p-row" style={{ gap: 4 }}>
        <span style={{ marginRight: 8, fontVariantNumeric: 'tabular-nums' }}>
          {from} – {to} din {pager.total} {label}
        </span>
        <button type="button" className="p-pn-page p-pn-page--edge" aria-label="Pagina anterioară" disabled={pager.page === 0} onClick={() => pager.setPage(pager.page - 1)}>
          <LuChevronLeft aria-hidden />
        </button>
        {pageNumbers(pager.page, pager.pages).map((index, position) =>
          index === null ? (
            <span key={`gap-${position}`} style={{ padding: '0 4px' }}>
              …
            </span>
          ) : (
            <button
              type="button"
              key={index}
              className={cx('p-pn-page', index === pager.page && 'is-current')}
              aria-current={index === pager.page ? 'page' : undefined}
              onClick={() => pager.setPage(index)}
            >
              {index + 1}
            </button>
          ),
        )}
        <button type="button" className="p-pn-page p-pn-page--edge" aria-label="Pagina următoare" disabled={pager.page >= pager.pages - 1} onClick={() => pager.setPage(pager.page + 1)}>
          <LuChevronRight aria-hidden />
        </button>
      </nav>
    </>
  )
}

// ─── Fișa unui client ────────────────────────────────────────────────────────────────────────

export function BackLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="p-pn-back" onClick={onClick}>
      <LuArrowLeft aria-hidden />
      {children}
    </button>
  )
}

export function PanelCard({ title, actions, children, sx }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; sx?: CSSProperties }) {
  return (
    <section className="p-pn-card" style={sx}>
      {(title || actions) && (
        <div className="p-pn-card__head">
          {title && <h2>{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}

export function Metric({ label, value, toneName }: { label: string; value: ReactNode; toneName?: PanelTone }) {
  return (
    <div className="p-pn-metric">
      <div className="p-pn-metric__label">{label}</div>
      <div className="p-pn-metric__value" data-tone={toneName}>
        {value}
      </div>
    </div>
  )
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <div className="p-pn-metrics">{children}</div>
}

/** Bara unui plafon: eticheta, o linie scurtă, suma și cât s-a umplut. */
export function MeterRow({ label, meta, value, ratio, toneName }: { label: string; meta?: ReactNode; value: ReactNode; ratio: number; toneName?: PanelTone }) {
  const clamped = Math.max(0, Math.min(1, ratio))
  return (
    <div className="p-pn-meter">
      <div className="p-pn-meter__head">
        <div style={{ minWidth: 0 }}>
          <div className="p-pn-meter__label">{label}</div>
          {meta && <div className="p-pn-person__meta">{meta}</div>}
        </div>
        <div className="p-pn-meter__value">{value}</div>
      </div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped * 100)} className="p-pn-meter__track">
        <div className="p-pn-meter__fill" data-tone={toneName} style={{ width: `${clamped * 100}%` }} />
      </div>
    </div>
  )
}

/** Rândurile unui calcul: etichetă la stânga, sumă la dreapta, totalul îngroșat. */
export function CalcRows({ rows }: { rows: { label: ReactNode; value: ReactNode; total?: boolean; strong?: boolean }[] }) {
  return (
    <dl className="p-pn-calc">
      {rows.map((row, index) => (
        <div key={index} className={cx('p-pn-calc__row', row.total && 'is-total', row.strong && 'is-strong')}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Sertarul din dreapta (profil fiscal, detalii), cu antet, conținut și butoane jos. */
export function SideSheet({ open, title, onClose, children, actions, width = 560 }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode; actions?: ReactNode; width?: number }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} width={width} footer={actions ? <div className="p-row" style={{ gap: 8, justifyContent: 'flex-end' }}>{actions}</div> : undefined}>
      {children}
    </Sheet>
  )
}

/** O notă scurtă sub o bară sau un calcul. */
export function Callout({ toneName, children }: { toneName?: PanelTone; children: ReactNode }) {
  return (
    <div className="p-pn-callout" data-tone={toneName}>
      {children}
    </div>
  )
}

/** Un rând din „Stare fiscală”: eticheta și valoarea, una sub alta. */
export function FactItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="p-pn-fact">
      <div className="p-pn-fact__label">{label}</div>
      <div className="p-pn-fact__value">{value}</div>
    </div>
  )
}
