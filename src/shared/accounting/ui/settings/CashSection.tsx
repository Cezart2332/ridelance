import { useState } from 'react'
import { LuCheck } from 'react-icons/lu'

import { Button, Note } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { CashRegisterState, CashRegisterStatus, PfaAccountingSummary } from '../../api/types'
import { canTransitionCash } from '../../cashWorkflow'
import { formatDate } from '../../format'
import { CASH_REGISTER_STATUS } from '../../statusLabels'
import { AccountingBadge, Fact, ReasonDialog } from '../components'
import { useNotify } from '../notify'

/** Traseul afișat: INACTIV → ÎN VERIFICARE → ACTIV (cererea clientului, `PENDING`, stă pe primul pas). */
const STEPS: { status: CashRegisterStatus; label: string }[] = [
  { status: 'NOT_REQUIRED_CURRENT_CONFIGURATION', label: 'Inactiv' },
  { status: 'IN_VERIFICATION', label: 'În verificare' },
  { status: 'ACTIVE', label: 'Activ' },
]

function stepOf(status: CashRegisterStatus): number {
  if (status === 'PENDING') return 0
  return STEPS.findIndex((step) => step.status === status)
}

interface Transition {
  to: CashRegisterStatus
  title: string
  confirmLabel: string
  description: string
}

const TRANSITIONS: Transition[] = [
  {
    to: 'IN_VERIFICATION',
    title: 'Pornește verificarea',
    confirmLabel: 'Trece în verificare',
    description: 'Clientul trimite dovada de fiscalizare a casei de marcat; numerarul rămâne inactiv până la verificare.',
  },
  {
    to: 'ACTIVE',
    title: 'Activează numerarul',
    confirmLabel: 'Activează',
    description: 'Dovada de fiscalizare e obligatorie. Se înregistrează cine a verificat și data activării.',
  },
  {
    to: 'NOT_REQUIRED_CURRENT_CONFIGURATION',
    title: 'Dezactivează numerarul',
    confirmLabel: 'Dezactivează',
    description: 'Rapoartele Z nu se mai pot încărca după dezactivare. Istoricul rămâne.',
  },
]

/** F7: activarea plăților în numerar, cu verificare obligatorie și dovada de fiscalizare. */
export function CashSection({ summary, cash, onChanged }: { summary: PfaAccountingSummary; cash: CashRegisterState; onChanged: () => void }) {
  const notify = useNotify()
  const [transition, setTransition] = useState<Transition | null>(null)
  const [evidence, setEvidence] = useState<File | null>(null)
  const available = summary.readOnly ? [] : TRANSITIONS.filter((item) => canTransitionCash(cash.status, item.to))
  const needsEvidence = transition?.to === 'ACTIVE'

  const close = () => {
    setTransition(null)
    setEvidence(null)
  }

  const submit = async (note: string) => {
    if (!transition) return
    let evidenceDocumentId: string | undefined
    if (needsEvidence) {
      if (!evidence) throw new Error('Încarcă dovada de fiscalizare.')
      evidenceDocumentId = (await accountingApi.pfas.uploadCashEvidence(summary.id, evidence)).documentId
    }
    await accountingApi.pfas.transitionCash(summary.id, { to: transition.to, note, evidenceDocumentId })
    notify(`Numerar: ${CASH_REGISTER_STATUS[transition.to].label}.`, 'success')
    setEvidence(null)
    onChanged()
  }

  const active = stepOf(cash.status)

  return (
    <section className="ac-card">
      <div className="ac-stack">
        <div className="ac-row ac-row--between">
          <h2 className="ac-title">Numerar și casa de marcat</h2>
          <AccountingBadge descriptor={CASH_REGISTER_STATUS[cash.status]} />
        </div>

        <ol className="ac-steps">
          {STEPS.map((step, index) => {
            const done = index < active || (cash.status === 'ACTIVE' && step.status === 'ACTIVE')
            return (
              <li key={step.status} className={done ? 'is-done' : index === active ? 'is-active' : undefined}>
                <span className="ac-steps__dot">{done ? <LuCheck aria-hidden /> : index + 1}</span>
                {step.label}
              </li>
            )
          })}
        </ol>

        {cash.status === 'PENDING' && <Note tone="accent">Clientul a cerut numerar în onboarding.</Note>}

        <div className="ac-facts">
          <Fact label="Cerut de client">{cash.cashRequested ? 'Da' : 'Nu'}</Fact>
          <Fact label="Data activării">{formatDate(cash.activationDate)}</Fact>
          <Fact label="Verificat de">{cash.verifiedBy?.name ?? '—'}</Fact>
          <Fact label="Dovada de fiscalizare">{cash.evidenceFile?.fileName ?? '—'}</Fact>
        </div>

        <Note tone="warn">Activează cash în conturile Fleet doar după verificare.</Note>

        {available.length > 0 && (
          <div className="ac-row">
            {available.map((item, index) => (
              <Button key={item.to} variant={index === 0 ? 'primary' : 'secondary'} onClick={() => setTransition(item)}>
                {item.title}
              </Button>
            ))}
          </div>
        )}
      </div>

      <ReasonDialog
        open={transition !== null}
        title={transition?.title ?? ''}
        description={transition?.description}
        reasonLabel="Notă"
        confirmLabel={transition?.confirmLabel}
        canSubmit={!needsEvidence || evidence !== null}
        onClose={close}
        onSubmit={submit}
      >
        {needsEvidence && (
          <label className="p-btn p-btn--secondary ac-filebtn">
            {evidence ? evidence.name : 'Încarcă dovada de fiscalizare (obligatoriu)'}
            <input type="file" accept="application/pdf,.pdf,image/*" onChange={(event) => setEvidence(event.target.files?.[0] ?? null)} />
          </label>
        )}
      </ReasonDialog>
    </section>
  )
}
