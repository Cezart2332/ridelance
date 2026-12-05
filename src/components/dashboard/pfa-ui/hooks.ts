import { createContext, useCallback, useContext, useState } from 'react'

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
