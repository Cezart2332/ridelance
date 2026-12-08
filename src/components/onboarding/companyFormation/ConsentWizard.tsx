import { useState } from 'react'
import { LuCheck } from 'react-icons/lu'

import type { LegalConsentStep } from '../../../services/companyFormation.service'
import { Button, Check } from '../../dashboard/pfa-ui'
import { PanelCard } from '../PanelCard'
import { AutoAdvanceFooter } from '../micro/AutoAdvanceFooter'

function Stepper({ total, current, accepted }: { total: number; current: number; accepted: boolean[] }) {
  return (
    <div className="o-dots" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`o-dot${accepted[i] ? ' is-done' : i === current ? ' is-active' : ''}`}>
          {accepted[i] && <LuCheck strokeWidth={3} />}
        </span>
      ))}
    </div>
  )
}

interface ConsentWizardProps {
  steps: LegalConsentStep[]
  /** Se apelează o singură dată, când toate declarațiile au fost acceptate. */
  onComplete: () => void
  disabled?: boolean
}

/**
 * Wizardul celor cinci declarații. Revenirea la un pas anterior nu debifează ce s-a acceptat
 * deja — omul recitește, nu reîncepe.
 */
export function ConsentWizard({ steps, onComplete, disabled }: ConsentWizardProps) {
  const [current, setCurrent] = useState(0)
  const [accepted, setAccepted] = useState<boolean[]>(() => steps.map(() => false))
  const step = steps[current]
  const isLast = current === steps.length - 1
  const allAccepted = accepted.every(Boolean)

  const advance = () => {
    if (isLast) {
      onComplete()
      return
    }
    setCurrent((c) => c + 1)
  }

  const toggle = (checked: boolean) => setAccepted(accepted.map((value, i) => (i === current ? checked : value)))

  const progress = ((current + (accepted[current] ? 1 : 0)) / steps.length) * 100

  return (
    <div className="o-stack" style={{ gap: 16 }}>
      <div className="o-cwhead">
        <p aria-live="polite" className="o-cwhead__pos">
          Pasul {current + 1} din {steps.length}
        </p>
        <Stepper total={steps.length} current={current} accepted={accepted} />
      </div>

      <div className="o-linebar" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <div className="o-linebar__fill" style={{ width: `${progress}%` }} />
      </div>

      <PanelCard title={step.title}>
        <div className="o-stack" style={{ gap: 16 }}>
          <p className="o-body">{step.body}</p>

          <div className={`o-accept${accepted[current] ? ' is-on' : ''}`}>
            <Check checked={accepted[current]} onChange={toggle} disabled={disabled}>
              {step.checkboxLabel}
            </Check>
          </div>
        </div>
      </PanelCard>

      <div>
        <Button variant="ghost" onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={disabled || current === 0}>
          Înapoi
        </Button>
      </div>

      {/* Bifa nu mai trece singură mai departe: declarația se acceptă cu „Continuă”. */}
      <AutoAdvanceFooter
        manual
        countdown={accepted[current] && !disabled && !(isLast && !allAccepted) ? { delayMs: 0, restartKey: String(current), paused: false } : null}
        onDone={advance}
        onStay={() => undefined}
      />
    </div>
  )
}
