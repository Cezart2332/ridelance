import { LuCircleCheck, LuRefreshCw } from 'react-icons/lu'

import { isAiPending, type DocumentSummary } from '../../../services/document.service'
import { Badge, Button } from '../../dashboard/pfa-ui'
import type { MicroStepAnswers, MicroStepView } from '../microStepTypes'

const byNewest = (a: DocumentSummary, b: DocumentSummary) =>
  new Date(b.uploadedAtUtc).getTime() - new Date(a.uploadedAtUtc).getTime()

interface StepSummaryProps {
  /** Micro-pașii pasului curent, mai puțin rezumatul însuși. */
  steps: MicroStepView[]
  answers: MicroStepAnswers
  documents: DocumentSummary[]
  onEdit: (id: string) => void
}

/**
 * Rezumatul pasului: ce a răspuns și ce a încărcat, cu posibilitatea de a schimba orice.
 *
 * Documentele care încă se citesc NU blochează — chip-ul „Se citește" o spune, butonul rămâne
 * activ. Dacă echipa respinge unul după ce a avansat, pasul se redeschide singur în rail.
 */
export function StepSummary({ steps, answers, documents, onEdit }: StepSummaryProps) {
  const docFor = (categories: string[]): DocumentSummary | null =>
    documents.filter((d) => categories.includes(d.category)).sort(byNewest)[0] ?? null

  const rows = steps.map((view) => {
    const { def } = view

    if (def.kind === 'upload' && def.document) {
      const doc = docFor([def.document.category])
      return {
        id: def.id,
        label: def.document.label,
        value: doc?.originalFileName ?? 'Neîncărcat',
        pending: doc !== null && isAiPending(doc),
      }
    }

    const answer = answers[def.id]

    // Bifuri multiple: se listează ce s-a ales, nu doar prima variantă.
    if (Array.isArray(answer)) {
      const titles = answer.map((value) => def.choices?.find((c) => c.value === value)?.title ?? value).join(', ')
      return { id: def.id, label: def.railLabel, value: titles || 'Nimic ales', pending: false }
    }

    // Câmpurile de text nu au valoare proprie sub `def.id` — se cheie pe câmp.
    if (def.kind === 'text') {
      const filled = (def.fields ?? [])
        .map((field) => answers[`${def.id}.${field.key}`])
        .filter((value): value is string => typeof value === 'string' && value.trim() !== '')
      return {
        id: def.id,
        label: def.railLabel,
        value: filled.length > 0 ? filled.join(' · ') : 'Necompletat',
        pending: false,
      }
    }

    const choice = def.choices?.find((c) => c.value === answer)
    return { id: def.id, label: def.railLabel, value: choice?.title ?? 'Confirmat din documente', pending: false }
  })

  return (
    <dl className="o-summary">
      {rows.map((row) => (
        <div key={row.id} className="o-summary__row">
          <div className="o-summary__text">
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>

          {row.pending ? (
            <Badge tone="neutral" icon={LuRefreshCw}>
              Se citește
            </Badge>
          ) : (
            <Badge tone="pos" icon={LuCircleCheck}>
              Gata
            </Badge>
          )}

          <Button variant="ghost" size="sm" onClick={() => onEdit(row.id)}>
            Modifică
          </Button>
        </div>
      ))}
    </dl>
  )
}
