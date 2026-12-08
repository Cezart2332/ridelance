import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { LuCircleAlert, LuCircleCheck, LuInfo, LuX } from 'react-icons/lu'

import { cx } from './format'
import { ToastContext, type ToastItem, type ToastTone } from './hooks'
import { IconButton, type Icon } from './primitives'

/** Portalul trebuie să stea în rădăcina `.p-root`, altfel pierde variabilele de temă. */
function usePortalRoot(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  // Cea mai adâncă rădăcină: site-ul e o `.p-root` deschisă, iar dashboardul își pune tema lui
  // într-o `.p-root` din interior. Dialogul trebuie să ia tema celei interioare.
  const roots = document.querySelectorAll<HTMLElement>('.p-root')
  return roots.length > 0 ? roots[roots.length - 1] : document.body
}

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return undefined
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [active, onClose])
}

/* ── Dialog ──────────────────────────────────────────────────────────────── */

interface DialogProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  width?: number
  /** Formular: Enter trimite. */
  onSubmit?: () => void
  /** Numele butonului de închidere, când „Închide" singur e ambiguu pe pagină. */
  closeLabel?: string
}

export function Dialog({ open, onClose, title, subtitle, children, footer, width, onSubmit, closeLabel = 'Închide' }: DialogProps) {
  const root = usePortalRoot()
  const titleId = useId()
  const panel = useRef<HTMLDivElement | null>(null)
  useEscape(open, onClose)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement as HTMLElement | null
    const first = panel.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
    first?.focus({ preventScroll: true })
    return () => previous?.focus?.({ preventScroll: true })
  }, [open])

  if (!open || !root) return null

  const content = (
    <>
      <div className="p-dialog__head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 className="p-dialog__title" id={titleId}>
            {title}
          </h2>
          {subtitle && <p className="p-dialog__sub">{subtitle}</p>}
        </div>
        <IconButton icon={LuX} label={closeLabel} size="sm" onClick={onClose} data-close="" />
      </div>
      {children && <div className="p-dialog__body">{children}</div>}
      {footer && <div className="p-dialog__foot">{footer}</div>}
    </>
  )

  return createPortal(
    <div className="p-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={panel}
        className="p-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ '--w': width ? `${width}px` : undefined } as CSSProperties}
      >
        {onSubmit ? (
          <form
            style={{ display: 'contents' }}
            onSubmit={(event) => {
              event.preventDefault()
              onSubmit()
            }}
          >
            {content}
          </form>
        ) : (
          content
        )}
      </div>
    </div>,
    root,
  )
}

/* ── Fereastră goală ─────────────────────────────────────────────────────── */

/**
 * Fereastra modală fără antet impus: pentru dialogurile mari care își desenează singure antetul
 * și subsolul (asistenți pe pași, formulare lungi). Pe telefon ocupă tot ecranul.
 */
export function Modal({
  open,
  onClose,
  label,
  children,
  width = 900,
  className,
  dismissible = true,
}: {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  width?: number
  className?: string
  /** Fals cât timp o operație nu trebuie întreruptă (plată în curs). */
  dismissible?: boolean
}) {
  const root = usePortalRoot()
  const panel = useRef<HTMLDivElement | null>(null)
  const close = useCallback(() => {
    if (dismissible) onClose()
  }, [dismissible, onClose])
  useEscape(open, close)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open || !root) return null
  return createPortal(
    <div className="p-overlay p-modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div ref={panel} tabIndex={-1} className={cx('p-modal', className)} role="dialog" aria-modal="true" aria-label={label} style={{ '--w': `${width}px` } as CSSProperties}>
        {children}
      </div>
    </div>,
    root,
  )
}

/* ── Ecran întreg (galerii) ──────────────────────────────────────────────── */

export function FullScreen({
  open,
  onClose,
  label,
  children,
  onKeyDown,
  className,
}: {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  onKeyDown?: (event: ReactKeyboardEvent<HTMLDivElement>) => void
  className?: string
}) {
  const root = usePortalRoot()
  const panel = useRef<HTMLDivElement | null>(null)
  useEscape(open, onClose)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open || !root) return null
  return createPortal(
    <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={['p-fullscreen', className].filter(Boolean).join(' ')} onKeyDown={onKeyDown}>
      {children}
    </div>,
    root,
  )
}

/* ── Panou lateral ───────────────────────────────────────────────────────── */

interface SheetProps {
  open: boolean
  onClose: () => void
  /** Titlul din antet. Fără el, antetul e al paginii (ex. meniul site-ului, cu logo). */
  title?: ReactNode
  /** Antet propriu, în locul titlului (logo + buton de închidere). */
  head?: ReactNode
  children: ReactNode
  footer?: ReactNode
  side?: 'right' | 'left' | 'bottom'
  width?: number
  label?: string
  className?: string
}

export function Sheet({ open, onClose, title, head, children, footer, side = 'right', width, label, className }: SheetProps) {
  const root = usePortalRoot()
  const panel = useRef<HTMLDivElement | null>(null)
  useEscape(open, onClose)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    panel.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open || !root) return null
  return createPortal(
    <div className="p-sheet-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label ?? (typeof title === 'string' ? title : undefined)}
        className={cx('p-sheet', side !== 'right' && `p-sheet--${side}`, className)}
        style={{ '--w': width ? `${width}px` : undefined, outline: 'none' } as CSSProperties}
      >
        {head ?? (
          title !== undefined && (
            <div className="p-sheet__head">
              <div className="p-sheet__title">{title}</div>
              <IconButton icon={LuX} label="Închide" size="sm" onClick={onClose} />
            </div>
          )
        )}
        <div className="p-sheet__body">{children}</div>
        {footer && <div className="p-sheet__foot">{footer}</div>}
      </div>
    </div>,
    root,
  )
}

/* ── Meniu ancorat ───────────────────────────────────────────────────────── */

interface PopoverProps {
  anchor: HTMLElement | null
  onClose: () => void
  children: ReactNode
  width?: number
  align?: 'start' | 'end'
  label?: string
}

export function Popover({ anchor, onClose, children, width, align = 'end', label }: PopoverProps) {
  const root = usePortalRoot()
  const panel = useRef<HTMLDivElement | null>(null)
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' })
  useEscape(!!anchor, onClose)

  useLayoutEffect(() => {
    if (!anchor) return undefined
    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const w = Math.min(width ?? panel.current?.offsetWidth ?? 240, window.innerWidth - 16)
      let left = align === 'end' ? rect.right - w : rect.left
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8))
      const h = panel.current?.offsetHeight ?? 0
      const below = rect.bottom + 6
      const top = below + h > window.innerHeight - 8 && rect.top - h - 6 > 8 ? rect.top - h - 6 : below
      setStyle({ top, left, width: width ? w : undefined })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchor, width, align])

  useEffect(() => {
    if (!anchor) return undefined
    const handler = (event: MouseEvent) => {
      const target = event.target as Node
      if (panel.current?.contains(target) || anchor.contains(target)) return
      onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [anchor, onClose])

  if (!anchor || !root) return null
  return createPortal(
    <div ref={panel} className="p-pop" style={style} role="menu" aria-label={label}>
      {children}
    </div>,
    root,
  )
}

export function MenuItem({ icon: IconCmp, children, hint, onClick, danger }: { icon?: Icon; children: ReactNode; hint?: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" className="p-menu-item" onClick={onClick} style={danger ? { color: 'var(--neg)' } : undefined}>
      {IconCmp && <IconCmp aria-hidden />}
      <span style={{ minWidth: 0 }}>
        {children}
        {hint && <small>{hint}</small>}
      </span>
    </button>
  )
}

/* ── Toast ───────────────────────────────────────────────────────────────── */

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)
  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = ++seq.current
    // Același mesaj, încă pe ecran, nu se dublează (de ex. un efect rulat de două ori).
    setItems((current) => (current.some((item) => item.message === message && item.tone === tone) ? current : [...current.slice(-2), { id, message, tone }]))
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4200)
  }, [])
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="p-toast-host" role="status" aria-live="polite">
        {items.map((item) => {
          const IconCmp = item.tone === 'error' ? LuCircleAlert : item.tone === 'success' ? LuCircleCheck : LuInfo
          return (
            <div key={item.id} className={cx('p-toast', `p-toast--${item.tone}`)}>
              <IconCmp aria-hidden />
              {item.message}
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}


/* ── Alegere de fișier ───────────────────────────────────────────────────── */

export function FilePick({
  onFile,
  accept,
  children,
  disabled,
  multiple,
  onFiles,
  testId,
}: {
  onFile?: (file: File) => void
  onFiles?: (files: File[]) => void
  accept?: string
  children: (open: () => void) => ReactNode
  disabled?: boolean
  multiple?: boolean
  testId?: string
}) {
  // Elementul ținut în stare, nu în ref: `open` e chemat de copii abia la click.
  const [input, setInput] = useState<HTMLInputElement | null>(null)
  const open = useCallback(() => input?.click(), [input])
  return (
    <>
      <input
        ref={setInput}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        data-testid={testId}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          if (!files.length) return
          if (onFiles) onFiles(files)
          else onFile?.(files[0])
        }}
      />
      {children(open)}
    </>
  )
}
