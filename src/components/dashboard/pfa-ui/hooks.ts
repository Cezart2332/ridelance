import { createContext, useCallback, useContext, useEffect, useState } from 'react'

/** Starea unui meniu: ancora și cele două funcții. */
export function useMenu() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const close = useCallback(() => setAnchor(null), [])
  const toggle = useCallback((event: { currentTarget: HTMLElement }) => {
    const target = event.currentTarget
    setAnchor((current) => (current ? null : target))
  }, [])
  return { anchor, open: !!anchor, close, toggle }
}

export type ToastTone = 'success' | 'error' | 'info'
export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

export const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {})

export const useToast = () => useContext(ToastContext)

/**
 * Potrivirea unei interogări media, cu ascultare la schimbare. Valoarea inițială e calculată
 * sincron, ca prima randare să nu clipească între varianta de telefon și cea de desktop.
 */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

/** Pragul desktop al kitului (900px — același cu `md` de dinainte). */
export const useIsDesktop = () => useMediaQuery('(min-width: 900px)')
