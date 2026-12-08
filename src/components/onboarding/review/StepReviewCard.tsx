import { LuArrowRight, LuCheck, LuFileText, LuHourglass, LuTriangleAlert } from 'react-icons/lu'
import type { ReactNode } from 'react'

import { Button } from '../../dashboard/pfa-ui'
import type { ReviewDocument, ReviewMode, TrailItem } from './reviewModel'

/**
 * Ce vede omul după ce a predat un pas: unde e verificarea, ce acte au ajuns și ce are de refăcut.
 *
 * Un singur card, trei stări. Fără paragrafe de liniștire: titlul spune starea, traseul spune unde
 * e, iar lista spune pe ce act. Singurul rând de text e cel care schimbă ce face omul mai departe —
 * motivul unei respingeri.
 */

type Tone = 'pos' | 'warn' | 'neg' | 'neutral'

const MODE: Record<ReviewMode, { tone: Tone; pill: string }> = {
  pending: { tone: 'warn', pill: 'În verificare' },
  approved: { tone: 'pos', pill: 'Aprobat' },
  correction: { tone: 'neg', pill: 'Corecturi necesare' },
}

const DOC_STATUS: Record<ReviewDocument['status'], { label: string; tone: Tone }> = {
  received: { label: 'Primit', tone: 'neutral' },
  verified: { label: 'Verificat', tone: 'pos' },
  rejected: { label: 'De reîncărcat', tone: 'neg' },
}

export interface StepReviewCardProps {
  mode: ReviewMode
  /** „Pasul 1 din 4 · Eligibilitate" — aceeași numărătoare ca în rail. */
  position: number
  total: number
  label: string
  documents: ReviewDocument[]
  /** Observația echipei, când pasul e întors fără ca un act anume să fie respins. */
  reason: string | null
  /** Etapele pasului, de la ce a trimis omul până la ce urmează. */
  trail: TrailItem[]
  /** Titlul, când cel generic n-ar fi adevărat pentru pasul ăsta. */
  title: string | null
  /** Singurul rând de sub titlu, cât pasul e la noi. */
  note: string | null
  /** Pasul următor e deja deschis. `null` cât timp îl ține închis verificarea. */
  continueLabel: string | null
  onContinue: () => void
  /** Deschide ecranele pasului: răspunsurile date, sau corectura cerută. */
  onOpenStep: () => void
  /** Deschide direct ecranul de încărcare al unui act respins. */
  onReupload: (category: string) => void
}

export function StepReviewCard({
  mode,
  position,
  total,
  label,
  documents,
  reason,
  trail,
  title: customTitle,
  note,
  continueLabel,
  onContinue,
  onOpenStep,
  onReupload,
}: StepReviewCardProps) {
  const rejected = documents.filter((doc) => doc.status === 'rejected')
  const hasDocuments = documents.length > 0

  const title =
    mode === 'approved'
      ? `Pasul ${position} a fost aprobat`
      : mode === 'pending'
        ? (customTitle ?? (hasDocuments ? 'Am primit documentele tale' : 'Am primit datele tale'))
        : rejected.length === 1
          ? 'Un document trebuie reîncărcat'
          : rejected.length > 1
            ? `${rejected.length} documente trebuie reîncărcate`
            : 'Pasul are observații'

  return (
    <section className="o-rv">
      <div className="o-rv__body">
        <div className="o-rv__top">
          <p className="o-rv__pos">
            Pasul {position} din {total} · {label}
          </p>
          <span role="status" className={`o-pill o-pill--${MODE[mode].tone}`}>
            {MODE[mode].pill}
          </span>
        </div>

        <h1 className="o-rv__title">{title}</h1>

        {mode === 'correction' && rejected.length === 0 && reason && <p className="o-rv__reason">{reason}</p>}

        {mode === 'pending' && note && <p className="o-rv__note">{note}</p>}

        <ol className="o-trail" aria-label="Etapele verificării">
          {trail.map((item, index) => (
            <li key={item.label} className={`o-trail__item${index < trail.length - 1 ? ' is-grow' : ''}`}>
              <TrailNode state={item.state} position={item.number ?? index + 1} />
              <span className="o-trail__label">{item.label}</span>
              {index < trail.length - 1 && <span aria-hidden className="o-trail__line" />}
            </li>
          ))}
        </ol>
      </div>

      {hasDocuments && (
        <ul className="o-rvdocs">
          {documents.map((doc) => (
            <DocumentRow key={doc.category} doc={doc} onReupload={() => onReupload(doc.category)} />
          ))}
        </ul>
      )}

      {(continueLabel || mode !== 'correction' || rejected.length === 0) && (
        <div className="o-rv__foot">
          {mode === 'correction' && rejected.length === 0 && (
            <Button variant="primary" onClick={onOpenStep}>
              Corectează
            </Button>
          )}
          {mode !== 'correction' && continueLabel && (
            <Button variant="primary" iconRight={LuArrowRight} onClick={onContinue}>
              {continueLabel}
            </Button>
          )}
          {mode !== 'correction' && (
            <Button variant="ghost" onClick={onOpenStep}>
              Vezi răspunsurile
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

/** Un punct de pe traseu. Starea se citește din iconiță, nu doar din culoare. */
function TrailNode({ state, position }: { state: TrailItem['state']; position: number }) {
  const variant = state === 'done' ? 'done' : state === 'current' ? 'current' : state === 'failed' ? 'failed' : state === 'next' ? 'next' : 'todo'
  const icon: ReactNode =
    state === 'done' ? <LuCheck strokeWidth={3} /> : state === 'current' ? <LuHourglass /> : state === 'failed' ? <LuTriangleAlert /> : position

  return (
    <span aria-hidden className={`o-node o-node--${variant}`}>
      {icon}
    </span>
  )
}

function DocumentRow({ doc, onReupload }: { doc: ReviewDocument; onReupload: () => void }) {
  const status = DOC_STATUS[doc.status]
  const isRejected = doc.status === 'rejected'

  return (
    <li className={`o-rvdoc${isRejected ? ' is-rejected' : ''}`}>
      <div className="o-rvdoc__row">
        <LuFileText aria-hidden />
        <span className="o-rvdoc__label">{doc.label}</span>
        <span className={`o-rvdoc__status${status.tone !== 'neutral' ? ` o-rvdoc__status--${status.tone}` : ''}`}>{status.label}</span>
      </div>

      {isRejected && (
        <div className="o-rvdoc__fix">
          <p className="o-rvdoc__note">{doc.note ?? 'Încarcă din nou documentul.'}</p>
          <Button variant="danger" size="sm" onClick={onReupload}>
            Reîncarcă
          </Button>
        </div>
      )}
    </li>
  )
}
