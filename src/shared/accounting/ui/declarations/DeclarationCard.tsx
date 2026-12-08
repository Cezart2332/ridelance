import { useState } from 'react'
import { LuCircleCheck, LuCircleX } from 'react-icons/lu'

import { Button, Note } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { DeclarationAction, DeclarationStatus, DeclarationSummary, DeclarationVersion } from '../../api/types'
import { availableOperations, DECLARATION_STEPPER, type DeclarationOperation } from '../../declarationWorkflow'
import { formatDateTime, formatLei, formatPeriod } from '../../format'
import { DECLARATION_STATUS, DECLARATION_TYPE_LABEL, VALIDATION_LEVEL_LABEL } from '../../statusLabels'
import { AccountingBadge, FilePick, ReasonDialog, Steps, TextInput } from '../components'
import { useAccountingNav } from '../navigation'
import { useAction } from '../notify'
import { openBlob, useApi } from '../useApi'
import { useJobRunner } from '../month/useJobRunner'
import { BreakdownDialog } from './BreakdownDialog'
import { XmlDialog } from './XmlDialog'

const OPERATION_LABEL: Record<DeclarationOperation, string> = {
  VALIDATE: 'Validează',
  MARK_SIGNED: 'Marchează semnat',
  MARK_SUBMITTED: 'Marchează depus',
  MARK_REJECTED: 'Marchează respins',
  REGENERATE: 'Regenerează',
  RECORD_INDEX: 'Indexul ANAF',
  UPLOAD_RECEIPT: 'Încarcă recipisa',
  CREATE_RECTIFICATION: 'Creează rectificativă',
}

/** Pasul din stepper pe care stă un status; erorile rămân pe pasul la care au apărut. */
function stepIndex(status: DeclarationStatus): number {
  if (status === 'VALIDATION_FAILED') return DECLARATION_STEPPER.indexOf('VALIDATED')
  if (status === 'REJECTED') return DECLARATION_STEPPER.indexOf('ACCEPTED')
  if (status === 'INDEX_RECEIVED') return DECLARATION_STEPPER.indexOf('SUBMITTED')
  return DECLARATION_STEPPER.indexOf(status)
}

function versionLabel(version: Pick<DeclarationVersion, 'versionNo' | 'kind'>): string {
  return `v${version.versionNo} · ${version.kind === 'RECTIFICATIVE' ? 'Rectificativă' : 'Inițială'}`
}

type Dialog = 'breakdown' | 'xml' | 'reject' | 'index' | 'rectification' | 'receipt' | 'sign' | 'submit' | null

/** F4: câte un card per declarație (D100, D301, D390) în dosarul PFA. */
export function DeclarationCard({
  summary,
  readOnly,
  onChanged,
}: {
  summary: DeclarationSummary
  readOnly: boolean
  onChanged: () => void
}) {
  const nav = useAccountingNav()
  const { busy, run } = useAction()
  const generation = useJobRunner(onChanged)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [history, setHistory] = useState(false)
  const [receiptNumber, setReceiptNumber] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const declarationId = summary.declarationId
  const detail = useApi(
    () => (declarationId ? accountingApi.declarations.get(declarationId) : Promise.resolve(null)),
    [declarationId, summary.status, summary.currentVersionId],
  )
  const versionId = summary.currentVersionId
  const validation = useApi(
    () => (versionId ? accountingApi.declarations.getValidation(versionId) : Promise.resolve(null)),
    [versionId, summary.status],
  )

  const current = detail.data?.versions.find((version) => version.id === versionId) ?? null
  const status = summary.status
  // QA 5: schimbările manuale de status (semnat, depus, respins, index) le face doar Adminul, cu motiv.
  const manual: DeclarationOperation[] = ['MARK_SIGNED', 'MARK_SUBMITTED', 'MARK_REJECTED', 'RECORD_INDEX']
  const operations = !readOnly && status && current
    ? availableOperations(status).filter((operation) => nav.role === 'Admin' || !manual.includes(operation))
    : []
  const title = DECLARATION_TYPE_LABEL[summary.type]
  const isD390 = summary.type === 'D390'
  // Avertismentele calculului (corelarea cu raportul, reținerea la sursă) stau în defalcare; se
  // arată pe card, fără să blocheze nimic.
  const breakdown = useApi(
    () => (versionId && !isD390 ? accountingApi.declarations.getBreakdown(versionId) : Promise.resolve(null)),
    [versionId, isD390],
  )
  const withholding = breakdown.data?.withholding ?? []
  const warnings = breakdown.data?.warnings ?? []
  const amountText = summary.amount === null ? '—' : isD390 ? '0 lei, doar raportare' : formatLei(summary.amount)

  const changed = () => {
    detail.reload()
    validation.reload()
    onChanged()
  }

  const transition = (action: DeclarationAction, note?: string) =>
    accountingApi.declarations.transition(versionId!, { action, note }).then(changed)

  const operate = (operation: DeclarationOperation) => {
    switch (operation) {
      case 'VALIDATE':
        return run('VALIDATE', () => transition('VALIDATE'), 'Validarea s-a încheiat.')
      case 'REGENERATE':
        return run('REGENERATE', () => transition('REGENERATE'), 'Declarația a fost regenerată.')
      case 'MARK_SIGNED':
        return setDialog('sign')
      case 'MARK_SUBMITTED':
        return setDialog('submit')
      case 'MARK_REJECTED':
        return setDialog('reject')
      case 'RECORD_INDEX':
        return setDialog('index')
      case 'UPLOAD_RECEIPT':
        return setDialog('receipt')
      case 'CREATE_RECTIFICATION':
        return setDialog('rectification')
    }
  }

  return (
    <section className="ac-card" aria-label={title}>
      <div className="ac-stack">
        <div className="ac-row ac-row--between" style={{ alignItems: 'flex-start' }}>
          <div className="ac-stack" style={{ gap: 2 }}>
            <h2 className="ac-title">{title}</h2>
            <span className="ac-caption">{current ? versionLabel(current) : status === 'DRAFT' ? 'Previzualizare, încă negenerată' : formatPeriod(summary.period)}</span>
          </div>
          <AccountingBadge descriptor={status ? DECLARATION_STATUS[status] : null} />
        </div>

        <div>
          <span className="ac-caption">{isD390 ? 'De plată' : 'Suma'}</span>
          {versionId ? (
            <button type="button" className="ac-amount" onClick={() => setDialog('breakdown')}>
              {amountText}
            </button>
          ) : (
            <span className="ac-amount">{amountText}</span>
          )}
          {withholding.map((item) => (
            <p key={item.platform} className="ac-text ac-muted">
              Reținere raportată de {item.platform}: {formatLei(item.reported)} · calculat {formatLei(item.calculated)}
            </p>
          ))}
        </div>

        {warnings.length > 0 && (
          <Note tone="warn">
            {warnings.map((warning) => (
              <div key={warning}>{warning}</div>
            ))}
          </Note>
        )}

        {summary.blockingReasons.length > 0 && (
          <Note
            tone={status === 'BLOCKED_MISSING_DOCUMENTS' ? 'neg' : 'warn'}
            actions={
              <Button size="sm" variant="ghost" onClick={() => nav.openPfa(summary.pfaId, 'documente', { luna: summary.period })}>
                Documente
              </Button>
            }
          >
            {summary.blockingReasons[0]}
          </Note>
        )}

        {/* O declarație rămasă în urmă (D100 după certificat): generarea lunii face doar tipurile lipsă. */}
        {!readOnly && status === 'DRAFT' && !current && (
          <div>
            <Button
              variant="primary"
              disabled={generation.running}
              onClick={() => void generation.start(() => accountingApi.months.generate(summary.period, summary.pfaId))}
            >
              {generation.running ? 'Se generează…' : 'Generează'}
            </Button>
          </div>
        )}

        {current && status && (
          <Steps
            scroll
            steps={DECLARATION_STEPPER.map((step, index) => {
              const failed = (status === 'VALIDATION_FAILED' && step === 'VALIDATED') || (status === 'REJECTED' && step === 'ACCEPTED')
              return {
                key: step,
                label: failed ? DECLARATION_STATUS[status].label : DECLARATION_STATUS[step].label,
                failed,
                done: index < stepIndex(status) || (status === 'ACCEPTED' && step === 'ACCEPTED'),
                active: index === stepIndex(status),
              }
            })}
          />
        )}

        {status === 'SUBMITTED' && <Note tone="warn">Depus nu înseamnă acceptat. Se așteaptă recipisa.</Note>}
        {current?.receiptNumber && status === 'ACCEPTED' && <p className="ac-text">Recipisa nr. {current.receiptNumber}</p>}

        {validation.data && (
          <div className="ac-stack" style={{ gap: 6 }}>
            <h4 className="ac-subtitle">Validare ({formatDateTime(validation.data.validatedAt)})</h4>
            {validation.data.levels.map((level) => (
              <div key={level.level} className="ac-level">
                {level.passed ? <LuCircleCheck className="ac-pos" aria-label="Trecut" /> : <LuCircleX className="ac-neg" aria-label="Picat" />}
                <div>
                  <span className="ac-name" style={{ fontSize: 13.5 }}>
                    {VALIDATION_LEVEL_LABEL[level.level]}
                  </span>
                  {level.messages.map((message, index) => (
                    <p key={index} className="ac-text ac-muted">
                      {message.field ? `${message.field}: ` : ''}
                      {message.text}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {(operations.length > 0 || current?.hasPdf || current?.hasXml) && (
          <div className="ac-row">
            {operations.map((operation, index) => (
              <Button
                key={operation}
                variant={operation === 'MARK_REJECTED' ? 'danger' : index === 0 ? 'primary' : 'secondary'}
                disabled={busy !== null}
                onClick={() => operate(operation)}
              >
                {busy === operation ? 'Se lucrează…' : OPERATION_LABEL[operation]}
              </Button>
            ))}
            {current?.hasPdf && (
              <Button variant="ghost" onClick={() => run('pdf', async () => openBlob(await accountingApi.declarations.getPdf(current.id)))}>
                Descarcă PDF
              </Button>
            )}
            {current?.hasXml && (
              <Button variant="ghost" onClick={() => setDialog('xml')}>
                Vezi XML
              </Button>
            )}
          </div>
        )}

        {detail.data && detail.data.versions.length > 0 && (
          <>
            <hr className="ac-divider" />
            <button type="button" className="ac-linkbtn" onClick={() => setHistory((value) => !value)} aria-expanded={history}>
              {history ? 'Ascunde istoricul versiunilor' : `Istoric versiuni (${detail.data.versions.length})`}
            </button>
            {history && (
              <div className="ac-stack" style={{ gap: 12 }}>
                {[...detail.data.versions].reverse().map((version) => (
                  <div key={version.id}>
                    <div className="ac-row">
                      <span className="ac-name" style={{ fontSize: 13.5 }}>
                        {versionLabel(version)}
                      </span>
                      <AccountingBadge descriptor={DECLARATION_STATUS[version.status]} />
                      <span className="ac-text">{isD390 ? '0 lei' : formatLei(version.amount)}</span>
                    </div>
                    {version.rectificationReason && <span className="ac-caption">Motiv: {version.rectificationReason}</span>}
                    {version.statusHistory.map((entry, index) => (
                      <span key={index} className="ac-caption">
                        {formatDateTime(entry.at)} · {DECLARATION_STATUS[entry.to].label} · {entry.by.name}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {dialog === 'breakdown' && versionId && (
        <BreakdownDialog versionId={versionId} type={summary.type} pfaId={summary.pfaId} period={summary.period} onClose={() => setDialog(null)} />
      )}
      {dialog === 'xml' && versionId && current && (
        <XmlDialog versionId={versionId} title={`${summary.type} · ${formatPeriod(summary.period)} · ${versionLabel(current)}`} onClose={() => setDialog(null)} />
      )}
      <ReasonDialog
        open={dialog === 'sign'}
        title={`Marchează ${summary.type} ca semnată`}
        reasonLabel="Motiv"
        confirmLabel="Marchează semnat"
        onClose={() => setDialog(null)}
        onSubmit={(reason) => transition('MARK_SIGNED', reason)}
      />
      <ReasonDialog
        open={dialog === 'submit'}
        title={`Marchează ${summary.type} ca depusă`}
        description="Statusul devine „Recipisă validă” doar după recipisă."
        reasonLabel="Motiv"
        confirmLabel="Marchează depus"
        onClose={() => setDialog(null)}
        onSubmit={(reason) => transition('MARK_SUBMITTED', reason)}
      />
      <ReasonDialog
        open={dialog === 'reject'}
        title={`Marchează ${summary.type} ca respinsă`}
        reasonLabel="Motivul respingerii"
        confirmLabel="Marchează respins"
        destructive
        onClose={() => setDialog(null)}
        onSubmit={(reason) => transition('MARK_REJECTED', reason)}
      />
      <ReasonDialog
        open={dialog === 'index'}
        title={`Indexul ANAF ${summary.type}`}
        reasonLabel="Index de încărcare"
        confirmLabel="Salvează"
        onClose={() => setDialog(null)}
        onSubmit={(index) => transition('RECORD_INDEX', index)}
      />
      <ReasonDialog
        open={dialog === 'rectification'}
        title={`Creează rectificativă ${summary.type}`}
        description="Se creează o versiune nouă din documentele și regulile de acum. Versiunea cu recipisă rămâne neschimbată."
        reasonLabel="Motivul rectificativei"
        confirmLabel="Creează rectificativa"
        onClose={() => setDialog(null)}
        onSubmit={(reason) => accountingApi.declarations.createRectification(declarationId!, { reason }).then(changed)}
      />
      <ReasonDialog
        open={dialog === 'receipt'}
        title={`Încarcă recipisa ${summary.type}`}
        requireReason={false}
        showReason={false}
        canSubmit={receiptFile !== null}
        confirmLabel="Încarcă"
        onClose={() => {
          setDialog(null)
          setReceiptFile(null)
          setReceiptNumber('')
        }}
        onSubmit={async () => {
          await accountingApi.declarations.uploadReceipt(versionId!, { file: receiptFile!, receiptNumber: receiptNumber.trim() || undefined })
          setReceiptFile(null)
          setReceiptNumber('')
          changed()
        }}
      >
        <div>
          <FilePick label="Alege fișierul recipisei" file={receiptFile} accept="application/pdf,.pdf,image/*" onPick={setReceiptFile} />
        </div>
        <TextInput label="Număr recipisă (opțional)" value={receiptNumber} onChange={setReceiptNumber} />
      </ReasonDialog>
    </section>
  )
}
