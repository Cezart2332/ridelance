import type { OnboardingAnswerRecord } from '../../../../services/onboarding.service'
import { Badge } from '../../pfa-ui'

function answerTone(record: OnboardingAnswerRecord): 'pos' | 'warn' | 'neutral' {
  if (record.value === 'yes') return 'pos'
  if (record.value === 'no') return 'warn'
  return 'neutral'
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/**
 * Ce a răspuns clientul la un pas: fiecare Da, fiecare Nu, alegerile și câmpurile completate
 * (fără parole). Unde a schimbat un răspuns, apare și ce răspunsese înainte.
 */
export function StepAnswers({ answers }: { answers: OnboardingAnswerRecord[] }) {
  return (
    <ul data-testid="onboarding-answers" className="p-answers">
      {answers.map((a) => (
        <li key={a.questionId}>
          <div className="p-answers__q">
            <span>{a.question}</span>
            <small>
              {formatWhen(a.answeredAtUtc)}
              {a.previousLabels.length > 0 && ` · înainte: ${a.previousLabels.join(' → ')}`}
            </small>
          </div>
          <Badge tone={answerTone(a)}>{a.valueLabel}</Badge>
        </li>
      ))}
    </ul>
  )
}
