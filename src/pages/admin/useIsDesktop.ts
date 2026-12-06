import { useEffect, useState } from 'react'

/** Lățimea de la care adminul are bară laterală (aceeași limită ca în `pfa.css`). */
export function useIsDesktop() {
  const query = '(min-width: 900px)'
  const [desktop, setDesktop] = useState(() => typeof window === 'undefined' || window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setDesktop(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return desktop
}
