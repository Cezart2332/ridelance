import {
  Children,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { LuCalendar, LuCheck, LuChevronDown, LuChevronLeft, LuChevronRight, LuClock } from 'react-icons/lu'

import {
  buildMonthGrid,
  compareParts,
  formatRo,
  parseIso,
  parseRo,
  shiftDay,
  shiftMonth,
  startOfToday,
  toIso,
  yearWindow,
  type DateParts,
} from '../../../utils/dateValue'
import { cx } from './format'

/*
 * Câmpurile de alegere ale kitului: listă, dată, lună, oră. Niciunul nu folosește controlul
 * nativ al browserului (`<select>`, `type="date"`, `type="month"`, `type="datetime-local"`):
 * acelea arată diferit în fiecare browser și sistem, iar calendarul lor urmează limba sistemului.
 *
 * Valorile rămân cele ale controalelor native (`aaaa-ll-zz`, `aaaa-ll`, `aaaa-ll-zzThh:mm`), ca
 * înlocuirea să nu atingă nicio stare de formular și niciun apel de API.
 */

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']
const MONTHS_SHORT = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.']
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const pad = (value: number) => String(value).padStart(2, '0')
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/* ── Panou ancorat (listă, calendar) ─────────────────────────────────────── */

function portalRoot(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  return (document.querySelector('.p-root') as HTMLElement | null) ?? document.body
}

/**
 * Panoul de sub un câmp. Se așază sub ancoră sau, dacă nu încape, deasupra ei; se închide la
 * click în afară, la Escape și la ieșirea ancorei din ecran.
 */
function Anchored({
  anchor,
  open,
  onClose,
  minWidth,
  matchWidth,
  children,
  className,
  role,
  label,
  id,
}: {
  anchor: HTMLElement | null
  open: boolean
  onClose: () => void
  minWidth?: number
  matchWidth?: boolean
  children: ReactNode
  className?: string
  role?: string
  label?: string
  id?: string
}) {
  const panel = useRef<HTMLDivElement | null>(null)
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' })

  useLayoutEffect(() => {
    if (!open || !anchor) return undefined
    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const width = Math.min(Math.max(matchWidth ? rect.width : 0, minWidth ?? 0, panel.current?.offsetWidth ?? 0), window.innerWidth - 16)
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      const height = panel.current?.offsetHeight ?? 0
      const below = rect.bottom + 6
      const top = below + height > window.innerHeight - 8 && rect.top - height - 6 > 8 ? rect.top - height - 6 : below
      setStyle({ top, left, width: matchWidth || minWidth ? width : undefined })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, anchor, minWidth, matchWidth])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node
      if (panel.current?.contains(target) || anchor?.contains(target)) return
      onClose()
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
        anchor?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, anchor, onClose])

  const root = portalRoot()
  if (!open || !anchor || !root) return null
  return createPortal(
    <div ref={panel} id={id} className={cx('p-pop', className)} style={style} role={role} aria-label={label}>
      {children}
    </div>,
    root,
  )
}

/* ── Select ──────────────────────────────────────────────────────────────── */

export interface SelectOption {
  value: string
  label: ReactNode
  /** Textul după care se caută la tastare. Implicit, eticheta, dacă e text. */
  text?: string
  disabled?: boolean
  group?: string
}

type OptionElement = ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean; label?: string }>

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ''
}

/** Opțiunile scrise ca `<option>` / `<optgroup>`, ca la elementul nativ. */
function optionsFromChildren(children: ReactNode, group?: string): SelectOption[] {
  const out: SelectOption[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return
    const element = child as OptionElement
    if (element.type === 'optgroup') {
      out.push(...optionsFromChildren(element.props.children, element.props.label))
      return
    }
    if (element.type === 'option') {
      const text = textOf(element.props.children)
      out.push({ value: String(element.props.value ?? text), label: element.props.children ?? text, text, disabled: element.props.disabled, group })
      return
    }
    // Fragmente și liste generate cu `.map`.
    const nested = (element.props as { children?: ReactNode }).children
    if (nested) out.push(...optionsFromChildren(nested, group))
  })
  return out
}

export interface SelectProps {
  value?: string | number | null
  /** Compatibil cu `<select>`: `event.target.value` e valoarea aleasă, ca text. */
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void
  /** Varianta directă, fără eveniment. */
  onValueChange?: (value: string) => void
  options?: ReadonlyArray<SelectOption>
  children?: ReactNode
  placeholder?: string
  disabled?: boolean
  id?: string
  name?: string
  className?: string
  style?: CSSProperties
  required?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
  'data-testid'?: string
  title?: string
}

/**
 * Lista derulantă a kitului. Se scrie ca un `<select>` (cu `<option>` în interior și `onChange`
 * pe eveniment) sau cu `options` și `onValueChange`.
 */
export function Select({
  value,
  onChange,
  onValueChange,
  options: given,
  children,
  placeholder,
  disabled,
  id,
  name,
  className,
  style,
  title,
  ...aria
}: SelectProps) {
  const options = useMemo(() => given ?? optionsFromChildren(children), [given, children])
  const current = value == null ? '' : String(value)
  const selected = options.find((option) => option.value === current)
  const [button, setButton] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const list = useRef<HTMLDivElement | null>(null)
  const typed = useRef({ text: '', at: 0 })
  const listId = useId()

  const close = useCallback(() => setOpen(false), [])

  const choose = (option: SelectOption) => {
    if (option.disabled) return
    setOpen(false)
    button?.focus()
    if (option.value === current) return
    onValueChange?.(option.value)
    if (onChange) {
      const target = { value: option.value, name: name ?? '' } as HTMLSelectElement
      onChange({ target, currentTarget: target } as ChangeEvent<HTMLSelectElement>)
    }
  }

  const openList = () => {
    if (disabled) return
    setActive(Math.max(0, options.findIndex((option) => option.value === current)))
    setOpen(true)
  }

  // Opțiunea activă rămâne la vedere când tastatura o mută sub marginea listei.
  useEffect(() => {
    if (!open) return
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const step = (from: number, delta: number) => {
    if (!options.length) return from
    let next = from
    for (let i = 0; i < options.length; i++) {
      next = (next + delta + options.length) % options.length
      if (!options[next].disabled) return next
    }
    return from
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return
    const { key } = event
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        event.preventDefault()
        openList()
      }
      return
    }
    if (key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => step(index, 1))
    } else if (key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => step(index, -1))
    } else if (key === 'Home') {
      event.preventDefault()
      setActive(step(-1, 1))
    } else if (key === 'End') {
      event.preventDefault()
      setActive(step(0, -1))
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      const option = options[active]
      if (option) choose(option)
    } else if (key === 'Tab') {
      setOpen(false)
    } else if (key.length === 1 && /\S/.test(key)) {
      // Tastarea sare la prima opțiune care începe cu literele scrise.
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase(), at: now }
      const match = options.findIndex((option) => !option.disabled && (option.text ?? textOf(option.label)).toLowerCase().startsWith(typed.current.text))
      if (match >= 0) setActive(match)
    }
  }

  const shown = selected ? selected.label : placeholder ?? options.find((option) => option.value === '')?.label ?? ''

  return (
    <>
      <button
        ref={setButton}
        type="button"
        id={id}
        name={name}
        title={title}
        className={cx('p-select', !selected && 'p-select--empty', className)}
        style={style}
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        data-value={current}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        {...aria}
      >
        <span className="p-select__value">{shown}</span>
        <LuChevronDown aria-hidden className="p-select__chevron" />
      </button>
      <Anchored anchor={button} open={open} onClose={close} matchWidth minWidth={180} className="p-listbox" role="listbox" label={aria['aria-label']} id={listId}>
        <div ref={list} className="p-listbox__scroll">
          {options.map((option, index) => {
            const header = option.group && option.group !== options[index - 1]?.group ? option.group : null
            const isSelected = option.value === current
            return (
              <div key={`${option.value}-${index}`}>
                {header && <div className="p-listbox__group">{header}</div>}
                <div
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  className={cx('p-listbox__option', index === active && 'p-listbox__option--active')}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  <span className="p-ellipsis">{option.label}</span>
                  {isSelected && <LuCheck aria-hidden />}
                </div>
              </div>
            )
          })}
        </div>
      </Anchored>
    </>
  )
}

/* ── Calendar ────────────────────────────────────────────────────────────── */

function Calendar({ value, min, max, onPick }: { value: DateParts | null; min: DateParts | null; max: DateParts | null; onPick: (parts: DateParts | null) => void }) {
  const today = startOfToday()
  const anchor = value ?? today
  const [view, setView] = useState({ year: anchor.year, month: anchor.month })
  const [mode, setMode] = useState<'day' | 'month' | 'year'>('day')
  const [focused, setFocused] = useState<DateParts>(anchor)
  const grid = useMemo(() => buildMonthGrid(view.year, view.month), [view.year, view.month])
  const blocked = (parts: DateParts) => (min !== null && compareParts(parts, min) < 0) || (max !== null && compareParts(parts, max) > 0)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const revealYear = useCallback((element: HTMLElement | null) => element?.scrollIntoView({ block: 'center' }), [])

  useEffect(() => {
    gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
  }, [focused, mode])

  const move = (next: DateParts) => {
    setFocused(next)
    if (next.year !== view.year || next.month !== view.month) setView({ year: next.year, month: next.month })
  }

  const onKeys = (event: KeyboardEvent) => {
    const keyed: Record<string, () => DateParts> = {
      ArrowLeft: () => shiftDay(focused, -1),
      ArrowRight: () => shiftDay(focused, 1),
      ArrowUp: () => shiftDay(focused, -7),
      ArrowDown: () => shiftDay(focused, 7),
      PageUp: () => shiftMonth(focused, -1),
      PageDown: () => shiftMonth(focused, 1),
    }
    const go = keyed[event.key]
    if (go) {
      event.preventDefault()
      move(go())
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!blocked(focused)) onPick(focused)
    }
  }

  const shift = (delta: number) => {
    const next = new Date(view.year, view.month + delta, 1)
    setView({ year: next.getFullYear(), month: next.getMonth() })
  }

  return (
    <div className="p-calendar">
      <div className="p-calendar__head">
        <button type="button" className="p-calendar__nav" aria-label="Luna anterioară" onClick={() => shift(-1)}>
          <LuChevronLeft aria-hidden />
        </button>
        <div className="p-row" style={{ gap: 2 }}>
          <button type="button" className="p-calendar__title" aria-pressed={mode === 'month'} onClick={() => setMode(mode === 'month' ? 'day' : 'month')}>
            {capital(MONTHS[view.month])}
          </button>
          <button type="button" className="p-calendar__title" aria-pressed={mode === 'year'} onClick={() => setMode(mode === 'year' ? 'day' : 'year')}>
            {view.year}
          </button>
        </div>
        <button type="button" className="p-calendar__nav" aria-label="Luna următoare" onClick={() => shift(1)}>
          <LuChevronRight aria-hidden />
        </button>
      </div>

      {mode === 'day' && (
        <>
          <div className="p-calendar__week" aria-hidden>
            {WEEKDAYS.map((day, index) => (
              <span key={index}>{day}</span>
            ))}
          </div>
          <div ref={gridRef} className="p-calendar__grid" role="grid" aria-label="Alege ziua" onKeyDown={onKeys}>
            {grid.map((cell) => {
              const isSelected = value !== null && compareParts(cell, value) === 0
              const isToday = compareParts(cell, today) === 0
              const isFocused = compareParts(cell, focused) === 0
              const off = blocked(cell)
              return (
                <button
                  key={toIso(cell)}
                  type="button"
                  role="gridcell"
                  tabIndex={isFocused ? 0 : -1}
                  disabled={off}
                  aria-selected={isSelected}
                  aria-label={`${cell.day} ${MONTHS[cell.month]} ${cell.year}`}
                  className={cx('p-calendar__day', cell.month !== view.month && 'p-calendar__day--out', isToday && 'p-calendar__day--today', isSelected && 'p-calendar__day--sel')}
                  onClick={() => onPick(cell)}
                  onFocus={() => setFocused(cell)}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>
        </>
      )}

      {mode === 'month' && (
        <div className="p-calendar__choices">
          {MONTHS_SHORT.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={index === view.month}
              onClick={() => {
                setView((v) => ({ ...v, month: index }))
                setMode('day')
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === 'year' && (
        <div className="p-calendar__choices p-calendar__choices--years">
          {yearWindow(view.year, min?.year, max?.year).map((year) => (
            <button
              key={year}
              ref={year === view.year ? revealYear : undefined}
              type="button"
              aria-pressed={year === view.year}
              onClick={() => {
                setView((v) => ({ ...v, year }))
                setMode('day')
              }}
            >
              {year}
            </button>
          ))}
        </div>
      )}

      <div className="p-calendar__foot">
        <button type="button" disabled={blocked(today)} onClick={() => onPick(today)}>
          Azi
        </button>
        <button type="button" onClick={() => onPick(null)}>
          Șterge
        </button>
      </div>
    </div>
  )
}

/* ── Dată ────────────────────────────────────────────────────────────────── */

export interface DateInputProps {
  /** ISO `aaaa-ll-zz`; șir gol = necompletat. */
  value: string | null | undefined
  onChange: (value: string) => void
  min?: string
  max?: string
  disabled?: boolean
  id?: string
  placeholder?: string
  style?: CSSProperties
  className?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  onBlur?: () => void
}

/** Data, în format românesc: se tastează (`zz.ll.aaaa`) sau se alege din calendar. */
export function DateInput({ value, onChange, min, max, disabled, id, placeholder = 'zz.ll.aaaa', style, className, onBlur, ...aria }: DateInputProps) {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const minParts = parseIso(min)
  const maxParts = parseIso(max)
  const outside = (iso: string) => {
    const parts = parseIso(iso)
    return !parts || (minParts !== null && compareParts(parts, minParts) < 0) || (maxParts !== null && compareParts(parts, maxParts) > 0)
  }
  const close = useCallback(() => setOpen(false), [])

  const typing = (text: string) => {
    setDraft(text)
    if (!text.trim()) return onChange('')
    const iso = parseRo(text)
    if (iso && !outside(iso)) onChange(iso)
  }

  return (
    <div ref={setBox} className={cx('p-datefield', disabled && 'p-datefield--disabled', className)} style={style}>
      <input
        id={id}
        className="p-input"
        value={draft ?? formatRo(value)}
        placeholder={placeholder}
        inputMode="numeric"
        maxLength={10}
        disabled={disabled}
        autoComplete="off"
        onChange={(event) => typing(event.target.value)}
        onBlur={() => {
          setDraft(null)
          onBlur?.()
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && event.altKey) {
            event.preventDefault()
            setOpen(true)
          }
        }}
        {...aria}
      />
      <button type="button" className="p-datefield__btn" disabled={disabled} aria-label={open ? 'Închide calendarul' : 'Deschide calendarul'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <LuCalendar aria-hidden />
      </button>
      <Anchored anchor={box} open={open} onClose={close} minWidth={280} className="p-pop--calendar" role="dialog" label="Calendar">
        <Calendar
          value={parseIso(value)}
          min={minParts}
          max={maxParts}
          onPick={(parts) => {
            setDraft(null)
            onChange(parts ? toIso(parts) : '')
            setOpen(false)
          }}
        />
      </Anchored>
    </div>
  )
}

/* ── Lună ────────────────────────────────────────────────────────────────── */

export interface MonthInputProps {
  /** `aaaa-ll`; șir gol = necompletat. */
  value: string | null | undefined
  onChange: (value: string) => void
  min?: string
  max?: string
  disabled?: boolean
  id?: string
  placeholder?: string
  style?: CSSProperties
  className?: string
  'aria-label'?: string
  /** Fără „Șterge”: luna e obligatorie. */
  required?: boolean
}

function formatMonth(value: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})/.exec(value ?? '')
  if (!match) return ''
  return `${capital(MONTHS[Number(match[2]) - 1] ?? '')} ${match[1]}`
}

/** Luna: un buton cu luna aleasă și o grilă de 12 luni, cu anul deasupra. */
export function MonthInput({ value, onChange, min, max, disabled, id, placeholder = 'Alege luna', style, className, required, ...aria }: MonthInputProps) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const now = new Date()
  const match = /^(\d{4})-(\d{2})/.exec(value ?? '')
  const [year, setYear] = useState(match ? Number(match[1]) : now.getFullYear())
  const close = useCallback(() => setOpen(false), [])
  const key = (y: number, m: number) => `${y}-${pad(m + 1)}`
  const blocked = (y: number, m: number) => (!!min && key(y, m) < min.slice(0, 7)) || (!!max && key(y, m) > max.slice(0, 7))

  return (
    <>
      <button
        ref={setButton}
        id={id}
        type="button"
        className={cx('p-select', !match && 'p-select--empty', className)}
        style={style}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-value={value ?? ''}
        onClick={() => {
          setYear(match ? Number(match[1]) : now.getFullYear())
          setOpen((v) => !v)
        }}
        {...aria}
      >
        <span className="p-select__value">{match ? formatMonth(value) : placeholder}</span>
        <LuCalendar aria-hidden className="p-select__icon" />
      </button>
      <Anchored anchor={button} open={open} onClose={close} minWidth={260} className="p-pop--calendar" role="dialog" label="Alege luna">
        <div className="p-calendar">
          <div className="p-calendar__head">
            <button type="button" className="p-calendar__nav" aria-label="Anul anterior" disabled={!!min && year <= Number(min.slice(0, 4))} onClick={() => setYear((y) => y - 1)}>
              <LuChevronLeft aria-hidden />
            </button>
            <span className="p-calendar__title" style={{ cursor: 'default' }}>
              {year}
            </span>
            <button type="button" className="p-calendar__nav" aria-label="Anul următor" disabled={!!max && year >= Number(max.slice(0, 4))} onClick={() => setYear((y) => y + 1)}>
              <LuChevronRight aria-hidden />
            </button>
          </div>
          <div className="p-calendar__choices">
            {MONTHS_SHORT.map((label, index) => (
              <button
                key={label}
                type="button"
                disabled={blocked(year, index)}
                aria-pressed={value?.slice(0, 7) === key(year, index)}
                aria-label={`${MONTHS[index]} ${year}`}
                className={cx(key(year, index) === key(now.getFullYear(), now.getMonth()) && 'p-calendar__choice--now')}
                onClick={() => {
                  onChange(key(year, index))
                  setOpen(false)
                  button?.focus()
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {!required && (
            <div className="p-calendar__foot">
              <button
                type="button"
                disabled={blocked(now.getFullYear(), now.getMonth())}
                onClick={() => {
                  onChange(key(now.getFullYear(), now.getMonth()))
                  setOpen(false)
                }}
              >
                Luna aceasta
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
              >
                Șterge
              </button>
            </div>
          )}
        </div>
      </Anchored>
    </>
  )
}

/* ── Oră ─────────────────────────────────────────────────────────────────── */

const TIMES = Array.from({ length: 96 }, (_, index) => `${pad(Math.floor(index / 4))}:${pad((index % 4) * 15)}`)

/** Ora, din sfert în sfert (`hh:mm`). O oră salvată în afara grilei rămâne afișată. */
export function TimeInput({ value, onChange, disabled, id, style, className, ...aria }: { value: string; onChange: (value: string) => void; disabled?: boolean; id?: string; style?: CSSProperties; className?: string; 'aria-label'?: string }) {
  const options = useMemo<SelectOption[]>(() => {
    const list = TIMES.map((time) => ({ value: time, label: time }))
    if (value && !TIMES.includes(value)) list.push({ value, label: value })
    return list.sort((a, b) => a.value.localeCompare(b.value))
  }, [value])
  return (
    <div className={cx('p-timefield', className)} style={style}>
      <LuClock aria-hidden />
      <Select id={id} value={value} options={options} onValueChange={onChange} disabled={disabled} placeholder="--:--" {...aria} />
    </div>
  )
}

/** Data și ora (`aaaa-ll-zzThh:mm`), ca `datetime-local`. */
export function DateTimeInput({ value, onChange, disabled, min, 'aria-label': label }: { value: string; onChange: (value: string) => void; disabled?: boolean; min?: string; 'aria-label'?: string }) {
  const [date, time] = (value ?? '').split('T')
  return (
    <div className="p-row" style={{ gap: 8 }}>
      <DateInput value={date ?? ''} min={min?.slice(0, 10)} disabled={disabled} aria-label={label ? `${label}: data` : 'Data'} onChange={(next) => onChange(next ? `${next}T${time || '09:00'}` : '')} style={{ flex: 1 }} />
      <TimeInput value={(time ?? '').slice(0, 5)} disabled={disabled || !date} aria-label={label ? `${label}: ora` : 'Ora'} onChange={(next) => onChange(date ? `${date}T${next}` : '')} style={{ width: 120 }} />
    </div>
  )
}

/* ── Căutare cu sugestii ─────────────────────────────────────────────────── */

/**
 * Câmp de text cu o listă de sugestii sub el (în locul `Autocomplete`-ului din MUI). Textul e liber;
 * alegerea unei sugestii cheamă `onPick`. Sugestiile le dă apelantul, deja filtrate.
 */
export function Combobox<T>({
  value,
  onInputChange,
  options,
  getLabel,
  onPick,
  loading,
  emptyText = 'Niciun rezultat',
  placeholder,
  disabled,
  id,
  'aria-label': ariaLabel,
  'aria-invalid': invalid,
}: {
  value: string
  onInputChange: (text: string) => void
  options: readonly T[]
  getLabel: (option: T) => string
  onPick: (option: T) => void
  loading?: boolean
  emptyText?: string
  placeholder?: string
  disabled?: boolean
  id?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
}) {
  const [input, setInput] = useState<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const close = useCallback(() => setOpen(false), [])

  const pick = (option: T) => {
    onPick(option)
    onInputChange(getLabel(option))
    setOpen(false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((index) => Math.min(options.length - 1, index + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(0, index - 1))
    } else if (event.key === 'Enter' && open && options[active]) {
      event.preventDefault()
      pick(options[active])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <>
      <input
        ref={setInput}
        id={id}
        className="p-input"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          onInputChange(event.target.value)
          setActive(-1)
          setOpen(true)
        }}
        onFocus={() => value && setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <Anchored anchor={input} open={open && !disabled} onClose={close} matchWidth minWidth={220} className="p-listbox" role="listbox" label={ariaLabel} id={listId}>
        <div className="p-listbox__scroll">
          {loading ? (
            <div className="p-listbox__empty">Se caută…</div>
          ) : options.length === 0 ? (
            <div className="p-listbox__empty">{emptyText}</div>
          ) : (
            options.map((option, index) => (
              <div
                key={`${getLabel(option)}-${index}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={cx('p-listbox__option', index === active && 'p-listbox__option--active')}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(option)}
              >
                <span className="p-ellipsis">{getLabel(option)}</span>
              </div>
            ))
          )}
        </div>
      </Anchored>
    </>
  )
}

/* ── Alegere multiplă din câteva opțiuni ───────────────────────────────── */

/**
 * Opțiuni puține, alese câte vrei (în locul `Autocomplete multiple` din MUI). Toate se văd deodată:
 * la sub douăzeci de opțiuni, o listă ascunsă doar ar adăuga un click. Ordinea rezultatului e cea
 * din `options`, nu cea a bifării.
 */
export function ChipPicker<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled,
}: {
  options: readonly T[]
  value: readonly T[]
  onChange: (value: T[]) => void
  label: string
  disabled?: boolean
}) {
  return (
    <div className="p-chippick" role="group" aria-label={label}>
      {options.map((option) => {
        const on = value.includes(option)
        return (
          <button
            key={option}
            type="button"
            className={cx('p-chip-btn', on && 'is-on')}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(options.filter((o) => (o === option ? !on : value.includes(o))))}
          >
            {on && <LuCheck aria-hidden />}
            {option}
          </button>
        )
      })}
    </div>
  )
}
