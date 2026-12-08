import type { ReactNode } from 'react'

import type { MicroStepIcon } from '../microStepTypes'
import { ICON_MAP } from './microStepIcons'

interface OnboardingCardProps {
  eyebrow: string
  icon: MicroStepIcon
  title: string
  /** Doar unde întrebarea are nevoie de o precizare (vezi `MicroStepDef.subtitle`). */
  subtitle?: string
  /** Tonul iconiței: `danger` pentru ecranul de blocaj, `success` pentru rezumatul închis. */
  tone?: 'accent' | 'danger' | 'success'
  children: ReactNode
  footer?: ReactNode
}

/**
 * Cardul central. Un singur lucru pe ecran: o iconiță, o întrebare, conținutul și footerul.
 * Ierarhia o fac spacing-ul și greutățile, nu culorile — de asta e un singur accent.
 */
export function OnboardingCard({ eyebrow, icon, title, subtitle, tone = 'accent', children, footer }: OnboardingCardProps) {
  const IconCmp = ICON_MAP[icon]

  return (
    <section className={`o-card o-card--${tone}`}>
      <span aria-hidden className="o-card__icon">
        <IconCmp aria-hidden />
      </span>
      <p className="o-card__eyebrow">{eyebrow}</p>
      <h1 className="o-card__title">{title}</h1>
      {subtitle && <p className="o-card__sub">{subtitle}</p>}
      <div className="o-card__body">{children}</div>
      {footer && <div className="o-card__foot">{footer}</div>}
    </section>
  )
}
