import type { ReactNode } from 'react'

import logo from '../../../assets/logo.svg'
import { ToastProvider } from '../../dashboard/pfa-ui'
import { MobileStepBar, MOBILE_BAR_HEIGHT } from '../rail/MobileStepBar'
import { StepRail } from '../rail/StepRail'
import { OnboardingTopBar } from './OnboardingTopBar'
import type { StepView } from '../stepModel'
import { SuccessDialogHost } from './SuccessDialogHost'
import '../onboarding.css'

/**
 * Cadrul onboardingului: bara de sus, rail-ul de pași din stânga, coloana de conținut și, opțional,
 * rail-ul din dreapta.
 *
 * Trăiește separat de `OnboardingShell` fiindcă îl folosesc DOUĂ fluxuri — înrolarea PFA și cea de
 * flotă. Cât timp fiecare își desena propriul cadru, cel de flotă avea alt antet, alt stepper și
 * alte spații: același produs, două aplicații diferite la vedere. Aici e o singură definiție, deci
 * „arată la fel" nu mai e o coincidență care se pierde la următoarea modificare.
 *
 * Nu știe nimic despre datele niciunuia dintre fluxuri: primește pașii deja calculați și randează.
 */
export interface OnboardingChromeProps {
  steps: StepView[]
  activeKey: string | null
  onSelectStep: (step: StepView) => void
  /** Timp estimat pentru pasul curent, afișat în cardul de progres al rail-ului. */
  estimate?: string | null

  stepPosition: number
  stepTotal: number
  stepLabel: string | null
  canGoBack: boolean
  onBack: () => void
  onLogout: () => void

  /** Rândul de sub logo, în capul rail-ului. Spune în ce flux ești. */
  brandCaption: string
  /** Lipit sub bara de sus, pe desktop: bannerul de mod dev. */
  banner?: ReactNode
  /** A doua bară de pe mobil, când fluxul are micro-pași. */
  mobileExtra?: ReactNode
  /** Cardul de ajutor din piciorul rail-ului. Depinde de contextul de suport, deci vine de sus. */
  support?: ReactNode
  /** Rail-ul din dreapta, cu progresul pasului curent. */
  rightRail?: ReactNode
  /**
   * Rail-ul din dreapta încape pe ecran. Când nu, conținutul lui coboară sub coloana centrală —
   * decizia e a apelantului, fiindcă el știe dacă are ce pune acolo.
   */
  showRightRail?: boolean
  /** `useMediaQuery` stă la apelant: shell-ul PFA îl folosește deja pentru alte decizii. */
  isMobile: boolean
  children: ReactNode
}

export function OnboardingChrome({
  steps,
  activeKey,
  onSelectStep,
  estimate,
  stepPosition,
  stepTotal,
  stepLabel,
  canGoBack,
  onBack,
  onLogout,
  brandCaption,
  banner,
  mobileExtra,
  support,
  rightRail,
  showRightRail = false,
  isMobile,
  children,
}: OnboardingChromeProps) {
  return (
    // `.p-root` dă variabilele și componentele kitului; `.o-root` adaugă ce e doar al înrolării.
    <div className="p-root o-root" data-theme="light">
      <ToastProvider>
        {isMobile ? (
          <>
            <MobileStepBar steps={steps} activeKey={activeKey} onSelect={onSelectStep} />
            {/* Spacer pentru bara fixă — sticky nu funcționează (overflow-x: hidden pe #root). */}
            <div style={{ height: `calc(${MOBILE_BAR_HEIGHT + 3}px + var(--sat, 0px))` }} />
            {mobileExtra}
          </>
        ) : (
          <>
            <div className="o-topfix">
              <OnboardingTopBar
                stepPosition={stepPosition}
                stepTotal={stepTotal}
                stepLabel={stepLabel}
                canGoBack={canGoBack}
                onBack={onBack}
                onLogout={onLogout}
              />
              {banner}
            </div>
            <div className="o-topspacer" />
          </>
        )}

        <div className="o-layout">
          {!isMobile && (
            <>
              {/* Rail fix + spacer, din același motiv: position: sticky e rupt în acest proiect. */}
              <nav aria-label="Pașii înrolării" className="o-rail">
                <div className="o-rail__brand">
                  <img src={logo} alt="RIDElance" />
                  <span>{brandCaption}</span>
                </div>

                {/* Doar lista de pași scrolează. Ajutorul nu are voie să dispară sub fold. */}
                <div className="o-rail__steps">
                  <StepRail steps={steps} activeKey={activeKey} onSelect={onSelectStep} estimate={estimate} />
                </div>

                {support && <div className="o-rail__foot">{support}</div>}
              </nav>
              <div className="o-railspacer" />
            </>
          )}

          <main className="o-main">
            {children}
            {rightRail && !showRightRail && <div className="o-main__below">{rightRail}</div>}
          </main>

          {rightRail && showRightRail && (
            <>
              <aside aria-label="Progresul pasului curent" className="o-aside">
                {rightRail}
              </aside>
              <div className="o-asidespacer" />
            </>
          )}
        </div>

        {/* Pe mobil, ajutorul nu are unde sta în rail — rămâne ancorat sub conținut. */}
        {isMobile && (
          <div className="o-mobilecontact">
            <a href="mailto:contact@ridelance.ro">contact@ridelance.ro</a>
          </div>
        )}
        <SuccessDialogHost />
      </ToastProvider>
    </div>
  )
}
