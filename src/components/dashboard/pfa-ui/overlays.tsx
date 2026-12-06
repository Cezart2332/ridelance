import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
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
  return (document.querySelector('.p-root') as HTMLElement | null) ?? document.body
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
}

export function Dialog({ open, onClose, title, subtitle, children, footer, width, onSubmit }: DialogProps) {
  const root = usePortalRoot()
  const titleId = useId()
  const panel = useRef<HTMLDivElement | null>(null)
  useEscape(open, onClose)

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement as HTMLElement | null
    const first = panel.current?.querySelector<HTMLElement>('input, select, textarea, button:not([aria-label="Închide"])')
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
        <IconButton icon={LuX} label="Închide" size="sm" onClick={onClose} />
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
