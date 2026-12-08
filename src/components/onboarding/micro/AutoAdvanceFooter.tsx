import { useEffect, useRef } from 'react'

import { Button } from '../../dashboard/pfa-ui'

export interface AutoAdvanceCountdown {
  /** Cât se așteaptă înainte de trecerea mai departe. */
  delayMs: number
  /** Schimbat, repornește numărătoarea (un răspuns nou, altă tastă). */
  restartKey: string
  /** Nu numărăm (o eroare pe ecran). */
  paused: boolean
}

interface AutoAdvanceFooterProps {
  /** Ce lipsește ca ecranul să fie gata. Se afișează doar când nu se poate merge mai departe. */
  reasons?: string[]
  countdown?: AutoAdvanceCountdown | null
  /** Omul a ales să rămână pe ecran. */
  stayed?: boolean
  /** Se lucrează (se salvează răspunsul, se trimite ceva). */
  busy?: boolean
  /** Numărătoarea s-a terminat: mergem mai departe. */
  onDone: () => void
  /** „Rămân aici”. */
  onStay: () => void
  /**
   * Buton „Continuă” în loc de numărătoare, oriunde omul scrie sau bifează: acolo trecerea singură
   * pleca înainte ca el să termine (la prima platformă bifată, la prima valoare validă).
   */
  manual?: boolean
}

/**
 * Footerul cardului de onboarding. Cu `manual`, un buton „Continuă”, activ când ecranul e gata —
 * pe ecranele cu câmpuri și bife. Altfel, ecranul terminat trece singur: o bară arată că urmează
 * pasul următor, iar „Rămân aici” oprește trecerea. Un ecran neterminat spune ce mai lipsește.
 */
export function AutoAdvanceFooter({ reasons = [], countdown, stayed, busy, onDone, onStay, manual = false }: AutoAdvanceFooterProps) {
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  const running = !manual && countdown != null && !countdown.paused && !stayed && !busy
  const delay = countdown?.delayMs ?? 0
  const restartKey = countdown?.restartKey ?? ''

  useEffect(() => {
    if (!running) return undefined
    const timer = window.setTimeout(() => onDoneRef.current?.(), delay)
    return () => window.clearTimeout(timer)
  }, [running, delay, restartKey])

  if (manual) {
    // O eroare pe ecran nu blochează butonul: „Continuă” e chiar reîncercarea.
    const ready = countdown != null
    const firstReason = reasons.filter(Boolean)[0]
    return (
      <div className="o-advfoot">
        {!ready && firstReason && (
          <p role="status" className="o-status">
            {firstReason}
          </p>
        )}
        <Button variant="primary" disabled={!ready || busy} onClick={onDone}>
          {busy ? 'Se salvează…' : 'Continuă'}
        </Button>
      </div>
    )
  }

  if (busy) {
    return (
      <p role="status" className="o-status o-status--end">
        Se salvează…
      </p>
    )
  }

  if (countdown && stayed) {
    return (
      <p role="status" className="o-status o-status--end">
        Ai rămas pe acest ecran. Când schimbi ceva, mergem mai departe singuri; poți alege și alt pas din listă.
      </p>
    )
  }

  if (countdown) {
    return (
      <div className="o-advance" role="status" aria-live="polite" data-testid="auto-advance">
        <div className="o-advance__top">
          <p className="o-status">{countdown.paused ? 'Mergem mai departe când se rezolvă eroarea.' : 'Continuăm automat…'}</p>
          {!countdown.paused && (
            <Button variant="link" size="sm" onClick={onStay}>
              Rămân aici
            </Button>
          )}
        </div>
        <div className="o-advance__track">
          {running && <div key={restartKey} className="o-advance__fill" style={{ animationDuration: `${delay}ms` }} />}
        </div>
      </div>
    )
  }

  if (reasons.length === 0) return null

  return (
    <div role="status" aria-live="polite" className="o-reasonlist">
      {reasons.map((reason) => (
        <p key={reason} className="o-status">
          {reason}
        </p>
      ))}
    </div>
  )
}
