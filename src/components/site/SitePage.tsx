import { useRef, type ReactNode } from 'react'

import { Title } from './Title'
import { useReveals } from './scroll'
import boulevard1280 from '../../assets/landing/erou-aprins-lat-1280.webp'
import boulevard1920 from '../../assets/landing/erou-aprins-lat-1920.webp'
import car960 from '../../assets/landing/masina-960.webp'
import car1920 from '../../assets/landing/masina-1920.webp'
import city1280 from '../../assets/landing/oras-lat-1280.webp'
import city1920 from '../../assets/landing/oras-lat-1920.webp'

const PHOTOS = {
  boulevard: { src: boulevard1280, srcSet: `${boulevard1280} 1280w, ${boulevard1920} 1920w` },
  car: { src: car960, srcSet: `${car960} 960w, ${car1920} 1920w` },
  city: { src: city1280, srcSet: `${city1280} 1280w, ${city1920} 1920w` },
}

/**
 * Cadrul paginilor de site, altele decât prima: antet de noapte cu titlul pe două greutăți, apoi
 * foaia albă cu conținutul, care urcă peste el. Bara de sus stă deasupra antetului, transparentă
 * (vezi `NIGHT_PAGES` din `siteHeader`).
 */
export function SitePage({
  thin,
  bold,
  photo,
  aside,
  children,
}: {
  thin: string
  bold: string
  /** Fără fotografie, antetul e scund: documentele legale n-au nevoie de decor. */
  photo?: keyof typeof PHOTOS
  /** Lângă titlu: comutatoare, cifre, un buton. */
  aside?: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useReveals(ref)

  return (
    <div ref={ref} className="s-pagewrap">
      <header className="s-night" data-tone="dark" data-photo={photo}>
        {photo && <img className="s-night__photo" {...PHOTOS[photo]} sizes="100vw" alt="" fetchPriority="high" />}
        <div className="s-container s-night__row">
          <Title as="h1" size="page" thin={thin} bold={bold} />
          {aside && <div className="s-night__aside">{aside}</div>}
        </div>
      </header>
      <div className="s-sheet" data-tone="light">
        {children}
      </div>
    </div>
  )
}
