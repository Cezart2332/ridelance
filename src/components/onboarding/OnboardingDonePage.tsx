import { LuHourglass } from 'react-icons/lu'
import { Navigate, useNavigate } from 'react-router-dom'

import { Button } from '../dashboard/pfa-ui'
import { StepStatusIcon } from './rail/StepStatusIcon'
import { stepStateLabel } from './stepModel'
import { useOnboarding } from './useOnboarding'

/**
 * Ecranul de după ultimul pas: șoferul și-a făcut partea peste tot, iar restul e al nostru.
 *
 * Până acum nu exista. Cine termina ultimul pas era trimis înapoi la primul pas nevalidat, fiindcă
 * „primul nefinalizat" era singura țintă de navigare — deci onboardingul părea că nu se termină.
 *
 * Arată fiecare pas cu starea lui: bifă pe ce e validat, clepsidră pe ce se verifică, semn de
 * exclamare pe ce a fost respins, cu drum direct înapoi în el. Când adminul validează ultimul pas,
 * shell-ul îl duce singur la alegerea abonamentului — starea se reîmprospătează periodic.
 */
export default function OnboardingDonePage() {
  const navigate = useNavigate()
  const { state, steps, loading } = useOnboarding()

  if (loading || !state) return null

  // Ajuns aici cu ceva încă de completat: îl trimitem acolo, nu îi spunem că a terminat.
  if (state.currentStep !== null) {
    const pending = steps.find((s) => s.key === state.currentStep)
    return <Navigate to={pending?.path ?? '/onboarding'} replace />
  }

  const rejected = steps.filter((s) => s.state === 'rejected')
  const validated = steps.filter((s) => s.state === 'approved').length

  return (
    <div className="o-done">
      <section className="o-done__hero">
        <div className="o-done__icon" aria-hidden>
          <LuHourglass />
        </div>
        <h1 className="o-done__title">Ai terminat onboardingul</h1>
        <p className="o-done__text">
          Echipa RIDElance verifică ce ai completat. Când totul e validat, te ducem direct la alegerea abonamentului.
        </p>
        <p className="o-done__count">
          {validated} din {steps.length} pași validați
        </p>
      </section>

      <div className="o-done__list">
        {steps.map((step) => (
          <div key={step.key} className="o-done__row">
            <StepStatusIcon state={step.state} order={step.order} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p className="o-done__label">{step.label}</p>
              <p className="o-done__state">{step.state === 'rejected' && step.reason ? step.reason : stepStateLabel(step.state)}</p>
            </div>
            {(step.state === 'rejected' || step.state === 'pending_review') && (
              <Button size="sm" variant={step.state === 'rejected' ? 'primary' : 'ghost'} onClick={() => navigate(step.path)}>
                {step.state === 'rejected' ? 'Corectează' : 'Vezi pasul'}
              </Button>
            )}
          </div>
        ))}
      </div>

      {rejected.length > 0 && (
        <p className="o-done__note">
          {rejected.length === 1
            ? 'Un pas are observații de la echipă. După ce îl corectezi, intră din nou în verificare.'
            : `${rejected.length} pași au observații de la echipă. După ce îi corectezi, intră din nou în verificare.`}
        </p>
      )}
    </div>
  )
}
