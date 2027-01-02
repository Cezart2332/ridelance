import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'

/**
 * Cine poate ascunde bara RIDElance de sus a site-ului public.
 *
 * Mini-site-ul unei firme are bara lui, cu logo-ul firmei și un buton înapoi spre RIDElance: două
 * bare una peste alta ar fi făcut pagina să pară a noastră, nu a firmei. Decizia stă la pagină, nu
 * într-o listă de adrese din layout: `/:companySlug` prinde orice adresă cu un singur segment, iar
 * doar pagina știe dacă a găsit o firmă sau arată un 404 (care își păstrează bara).
 */
export const SiteHeaderContext = createContext<(hidden: boolean) => void>(() => undefined)

/**
 * Ascunde bara de sus cât timp componenta e montată și `hidden` e adevărat. `useLayoutEffect`,
 * nu `useEffect`: bara dispare înaintea primului cadru desenat, fără să clipească.
 */
export function useHideSiteHeader(hidden: boolean): void {
  const setHidden = useContext(SiteHeaderContext)

  useLayoutEffect(() => {
    if (!hidden) return
    setHidden(true)
    return () => setHidden(false)
  }, [hidden, setHidden])
}

export type HeaderTone = 'light' | 'dark'

/** Înălțimea la care se citește tonul: mijlocul barei. */
const PROBE_Y = 34

/** Paginile care încep cu antet de noapte (prima pagină și cele pe `SitePage`): bara stă peste el. */
const NIGHT_PAGES = new Set([
  '/',
  '/servicii',
  '/masini',
  '/orase-ridesharing',
  '/abonamente-preturi',
  '/fiscal',
  '/parteneri',
  '/despre-ridelance',
  '/contact',
  '/termeni-si-conditii',
  '/privacy-policy',
  '/politica-cookies',
  '/politica-plati-abonamente',
])

export const isNightPage = (pathname: string) => {
  const path = pathname.replace(/\/+$/, '') || '/'
  return NIGHT_PAGES.has(path) || path.startsWith('/parteneri/')
}

/**
 * Tonul barei pe o pagină cu antet de noapte: al secțiunii care trece pe sub ea (`data-tone`). Pornește închis,
 * fiindcă pagina începe cu noaptea — și copia salvată la build tot așa arată.
 */
export function useHeaderTone(enabled: boolean): HeaderTone {
  const [tone, setTone] = useState<HeaderTone>('dark')

  useEffect(() => {
    if (!enabled) return
    let frame = 0
    const read = () => {
      frame = 0
      let next: HeaderTone = 'dark'
      // Ultima care se potrivește: hero-ul rămâne pe loc sub secțiunea care urcă peste el.
      document.querySelectorAll<HTMLElement>('main [data-tone]').forEach((section) => {
        const { top, bottom } = section.getBoundingClientRect()
        if (top <= PROBE_Y && bottom > PROBE_Y) next = section.dataset.tone === 'light' ? 'light' : 'dark'
      })
      setTone(next)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    // Secțiunile apar odată cu pagina, iar una își schimbă tonul pe loc (ziua din aplicație).
    const observer = new MutationObserver(schedule)
    const main = document.querySelector('main')
    if (main) observer.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tone'] })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      observer.disconnect()
    }
  }, [enabled])

  return enabled ? tone : 'light'
}
