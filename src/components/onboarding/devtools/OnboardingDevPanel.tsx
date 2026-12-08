import { LuBug, LuRotateCcw } from 'react-icons/lu'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { microStepsOf } from '../config'
import { onboardingService } from '../../../services/onboarding.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { Badge, Button, Sheet } from '../../dashboard/pfa-ui'
import { useOnboarding } from '../useOnboarding'

/**
 * Panoul de dezvoltare pentru onboarding (spec fix-uri §13.3).
 *
 * Arborele complet: secțiunile (cei 6 pași mari) cu micro-pașii lor dedesubt, pasul curent
 * evidențiat. Click pe orice micro-pas duce direct la el — testarea unui bug de la pasul 06 nu
 * mai cere reparcurgerea întregului flux.
 *
 * Se randează doar când serverul spune `devToolsEnabled` — vezi `OnboardingDevToolsGate`.
 * Nu există un al doilea comutator la build: oricum endpoint-urile sunt cele care decid, iar
 * două flaguri însemnau două lucruri de pornit ca să meargă unul.
 */

/** Scurtătura de deschidere. Ctrl+Shift+D nu se bate cu nimic din browser pe Linux/Windows. */
const SHORTCUT = { key: 'd', ctrl: true, shift: true }

/** Deep link: `?devStep=<idMicroPas>` aterizează direct pe ecranul cerut, după un salt. */
const DEEP_LINK_PARAM = 'devStep'

export default function OnboardingDevPanel() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { state, steps, refresh } = useOnboarding()

  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Ctrl+Shift+D: panoul se deschide fără să existe un buton mereu pe ecran.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey !== SHORTCUT.ctrl || event.shiftKey !== SHORTCUT.shift) return
      if (event.key.toLowerCase() !== SHORTCUT.key) return
      event.preventDefault()
      setOpen((current) => !current)
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const registrationId = state?.pfaRegistrationId ?? null

  const run = async (action: () => Promise<void>) => {
    if (!registrationId) return
    setBusy(true)
    setError(null)
    try {
      await action()
      await refresh()
    } catch (err) {
      setError(getErrorMessage(err, 'Comanda dev a eșuat.'))
    } finally {
      setBusy(false)
    }
  }

  /** Salt la un micro-pas: fixtures pe pașii anteriori, apoi navigare pe ecranul cerut. */
  const jumpTo = async (macroKey: string, microId: string, path: string) => {
    await run(() => onboardingService.devJumpToStep(registrationId!, macroKey))
    navigate(`${path}?pas=${microId}`)
    setOpen(false)
  }

  /**
   * `?devStep=<idMicroPas>` la reîncărcarea paginii: găsim pasul mare căruia îi aparține,
   * sărim acolo cu fixtures și aterizăm pe ecran. Parametrul se consumă, ca un refresh ulterior
   * să nu reia saltul.
   */
  useEffect(() => {
    const requested = searchParams.get(DEEP_LINK_PARAM)
    if (!requested || !registrationId || !state?.devToolsEnabled) return

    const owner = steps.find((step) =>
      microStepsOf(step.key).some((def) => def.id === requested),
    )

    const next = new URLSearchParams(searchParams)
    next.delete(DEEP_LINK_PARAM)
    setSearchParams(next, { replace: true })

    // Amânat un tick: saltul e o cerere de rețea plus o navigare, nu o sincronizare de stare,
    // deci n-are ce căuta în corpul efectului.
    if (owner) {
      const timer = window.setTimeout(() => void jumpTo(owner.key, requested, owner.path), 0)
      return () => window.clearTimeout(timer)
    }

    return undefined
    // Se execută o singură dată pe parametru; restul dependențelor sunt citite la execuție.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, registrationId, state?.devToolsEnabled, steps])

  if (!state?.devToolsEnabled) return null

  return (
    <>
      <button type="button" className="o-devfab" aria-label="Unelte de dezvoltare" onClick={() => setOpen(true)}>
        <LuBug aria-hidden />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Unelte de dezvoltare" side="right" width={420}>
        <div className="o-stack" style={{ gap: 16 }}>
          <p className="o-tiny">Ctrl+Shift+D · sandbox: fără plăți, fără emailuri, dosare cu filigran „TEST".</p>

          {error && <p className="o-err">{error}</p>}

          <div className="o-yesno">
            <Button
              size="sm"
              icon={LuRotateCcw}
              disabled={busy || !registrationId}
              onClick={() => void run(() => onboardingService.devReset(registrationId!, 'all'))}
            >
              Resetează tot
            </Button>
            <Button
              size="sm"
              disabled={busy || !registrationId || !state.currentStep}
              onClick={() => void run(() => onboardingService.devCompleteStep(registrationId!, state.currentStep!))}
            >
              Completează secțiunea
            </Button>
          </div>

          {steps.map((step) => {
            const micro = microStepsOf(step.key)
            const isCurrent = state.currentStep === step.key

            return (
              <div key={step.key} className="o-devsec">
                <div className="o-devsec__head">
                  <p className={`o-devsec__title${isCurrent ? ' is-current' : ''}`}>{step.label}</p>
                  <Badge tone={isCurrent ? 'accent' : 'neutral'}>{isCurrent ? 'curent' : step.state}</Badge>
                </div>

                <div className="o-devsec__micro">
                  {micro.length === 0 && <p className="o-tiny">Pas fără micro-pași configurați.</p>}
                  {micro.map((def) => (
                    <Button key={def.id} variant="ghost" size="sm" disabled={busy || !registrationId} onClick={() => void jumpTo(step.key, def.id, step.path)}>
                      {def.railLabel}
                    </Button>
                  ))}
                </div>

                <div className="o-devsec__actions">
                  <Button
                    variant="link"
                    size="sm"
                    disabled={busy || !registrationId}
                    onClick={() => void run(() => onboardingService.devCompleteStep(registrationId!, step.key))}
                  >
                    Completează cu date de test
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy || !registrationId}
                    onClick={() => void run(() => onboardingService.devReset(registrationId!, 'step', step.key))}
                  >
                    Resetează
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </Sheet>
    </>
  )
}
