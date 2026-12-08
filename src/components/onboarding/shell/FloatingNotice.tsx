import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { LuX } from 'react-icons/lu'

import { IconButton, Note, type Tone } from '../../dashboard/pfa-ui'

/**
 * Mesaj plutitor, jos pe mijloc, care se închide singur. Pentru anunțurile shell-ului
 * (pas redeschis, pas blocat) care trebuie să apară peste orice ecran al fluxului.
 */
export function FloatingNotice({
  open,
  tone = 'accent',
  autoHideMs = 6000,
  onClose,
  children,
}: {
  open: boolean
  tone?: Tone
  autoHideMs?: number
  onClose: () => void
  children: ReactNode
}) {
  // Apelantul poate da o funcție nouă la fiecare randare; timerul nu trebuie să o ia de la capăt.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => close.current(), autoHideMs)
    return () => clearTimeout(timer)
  }, [open, autoHideMs])

  if (!open || typeof document === 'undefined') return null
  const roots = document.querySelectorAll<HTMLElement>('.p-root')
  const host = roots.length > 0 ? roots[roots.length - 1] : document.body

  return createPortal(
    <div className="o-float" role={tone === 'neg' ? 'alert' : 'status'}>
      <Note tone={tone} title={children} actions={<IconButton icon={LuX} label="Închide" size="sm" onClick={onClose} />} />
    </div>,
    host,
  )
}
