import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'

import logoDark from '../../assets/logowithmotto-dark.svg'
import { AUTH_COLORS, AUTH_FORM_CONTENT } from '../../components/auth/shell/authTheme'
import { CURTAIN_COLOR, CURVE_HEIGHT, CURVE_PATH, authHeaderHeight } from './curtainGeometry'
import { useCurtainPhase } from './curtainStore'
import { useSafeAreaTop } from './useSafeAreaTop'
import '../native.css'

/** Pasul dintre elementele formularului care intră pe rând. */
const STAGGER_S = 0.07

/**
 * Autentificarea în aplicația mobilă: antet închis la culoare, cu marginea de jos curbată, și
 * formularul dedesubt.
 *
 * Antetul are exact forma în care se strânge cortina de la pornire (`NativeCurtain`), deci trecerea
 * nu sare. Logoul din antet și formularul intră abia după ce cortina a terminat — până atunci ar fi
 * fost oricum sub ea.
 */
export function NativeAuthLayout({ children }: { children: ReactNode }) {
  const phase = useCurtainPhase()
  const [viewport, setViewport] = useState(() => window.innerHeight)
  useEffect(() => {
    const onResize = () => setViewport(window.innerHeight)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Cortina e încă peste ecran la pornire: conținutul așteaptă. După login, cortina acoperă ecranul
  // de pe loc, deci conținutul rămâne cum e.
  const ready = phase === 'hidden' || phase === 'covering' || phase === 'covered' || phase === 'exit'
  // Antetul urcă și sub bara de stare, ca fundalul închis să ajungă până sus.
  const headerHeight = authHeaderHeight(viewport) + useSafeAreaTop()

  return (
    <div className="n-auth" style={{ backgroundColor: AUTH_COLORS.page, color: AUTH_COLORS.text }}>
      <div className="n-auth__top">
        <div className="n-auth__head" style={{ height: headerHeight, backgroundColor: CURTAIN_COLOR }}>
          <img
            src={logoDark}
            alt="RIDElance — Independent. Dar nu singur."
            className={ready ? 'n-auth__logo is-ready' : 'n-auth__logo'}
          />
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="n-auth__curve" style={{ height: CURVE_HEIGHT }}>
          <path d={CURVE_PATH} fill={CURTAIN_COLOR} />
        </svg>
      </div>

      <main className="n-auth__main">
        {/* Fiecare bloc al formularului (titlul, câmpurile, bifa, butonul) intră pe rând. */}
        <div
          className={ready ? 'n-auth__form is-ready' : 'n-auth__form'}
          style={{ maxWidth: AUTH_FORM_CONTENT, '--stagger': `${STAGGER_S}s` } as CSSProperties}
        >
          {children}
        </div>
      </main>
    </div>
  )
}
