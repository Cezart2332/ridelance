import { STEP_INTRO, type StepIntro } from '../config/stepIntro'

/**
 * Antetul pasului, deasupra cardului cu întrebări: la ce pas ești, ce se cere și cât ține.
 * Nu repetă întrebarea curentă — ar fi al doilea titlu pe ecran.
 */
interface StepIntroCardProps {
  /** Cheia pasului mare: `eligibility`, `pfa`, … Fără o intrare în `STEP_INTRO`, nu se randează. */
  stepKey: string | null
  /** Numărul pasului, așa cum îl numără rail-ul. */
  position: number
  total: number
  /** Eticheta pasului, de la server — aceeași care apare în rail și în bara de sus. */
  label: string | null
  /** Estimarea de completare, dacă mai e ceva de completat. Vine din `stepEstimate`. */
  estimate: string | null
  /** Catalogul din care se citește antetul. Înrolarea de flotă are pașii ei, cu alte chei. */
  intros?: Record<string, StepIntro>
}

export function StepIntroCard({ stepKey, position, total, label, estimate, intros = STEP_INTRO }: StepIntroCardProps) {
  const intro = stepKey ? intros[stepKey] : undefined
  if (!intro) return null

  // Durata stă prima: e întrebarea pe care și-o pune oricine deschide un pas nou.
  const chips = [...(estimate ? [estimate] : []), ...intro.tags]

  return (
    <section className="o-intro">
      <p className="o-intro__eyebrow">
        Pasul {position} din {total}
        {label ? ` · ${label}` : null}
      </p>
      <p className="o-intro__title">
        {intro.lead} <em>{intro.accent}</em>
      </p>
      {chips.length > 0 && (
        <div className="o-chips">
          {chips.map((chip) => (
            <span key={chip} className="o-chip">
              {chip}
            </span>
          ))}
        </div>
      )}
    </section>
  )
}
