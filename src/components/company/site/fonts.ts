import { useEffect } from 'react'

/** Fonturile site-urilor de firmă. Se aduc doar când pagina le folosește: restul site-ului nu le plătește. */
const LOADERS: Record<string, () => Promise<unknown>> = {
  elegant: () => import('@fontsource-variable/playfair-display'),
  editorial: () => import('@fontsource-variable/fraunces'),
  sport: () => import('@fontsource-variable/oswald'),
  prietenos: () => import('@fontsource-variable/nunito'),
  tehnic: () => import('@fontsource-variable/space-grotesk'),
  puternic: () => import('@fontsource-variable/archivo'),
  mono: () => import('@fontsource-variable/jetbrains-mono'),
}

export function useSiteFont(font: string) {
  useEffect(() => {
    // Fără font, pagina rămâne lizibilă cu cel de rezervă.
    LOADERS[font]?.().catch(() => undefined)
  }, [font])
}
