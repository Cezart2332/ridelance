import { useEffect, useState } from 'react'
import { LuCircleAlert, LuCircleCheck, LuCircleX, LuSearchX } from 'react-icons/lu'

import { Button, Dialog, Note, Spinner, Textarea, Field } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { ExtractedFieldKey, ExtractedFields, PlatformDocumentDetail } from '../../api/types'
import { EMPTY, formatAmount, formatDate, formatDateTime, formatMoney, formatPeriod, parseAmount } from '../../format'
import {
  DECLARATION_STATUS,
  DOCUMENT_CHECK_LABEL,
  PLATFORM_DOCUMENT_STATUS,
  PLATFORM_DOCUMENT_TYPE_LABEL,
  PLATFORM_LABEL,
} from '../../statusLabels'
import { AccountingBadge, Chip, ErrorBlock, TextInput } from '../components'
import { useAccountingNav } from '../navigation'
import { useAction } from '../notify'
import { POLL_INTERVAL_MS, useApi } from '../useApi'
import { PdfViewer } from './PdfViewer'
import { normalizeForSearch } from './search'

type EditableKey = Exclude<ExtractedFieldKey, 'otherAmounts'>

interface FieldSpec {
  key: EditableKey
  label: string
  kind: 'text' | 'date' | 'amount'
}

function fieldSpecs(detail: PlatformDocumentDetail): FieldSpec[] {
  const report = detail.documentType === 'PLATFORM_REPORT'
  return [
    { key: 'supplierName', label: 'Furnizor', kind: 'text' },
    { key: 'supplierVatId', label: 'Cod TVA', kind: 'text' },
    { key: 'supplierCountry', label: 'Țară', kind: 'text' },
    ...(report ? [] : [{ key: 'invoiceNumber', label: 'Nr. factură', kind: 'text' } as const]),
    { key: 'invoiceDate', label: report ? 'Data raportului' : 'Data facturii', kind: 'date' },
    { key: 'periodFrom', label: 'Perioada de la', kind: 'date' },
    { key: 'periodTo', label: 'Perioada până la', kind: 'date' },
    // Luna fiscală a facturilor săptămânale Uber: data impozitării, nu data facturii.
    ...(report ? [] : [{ key: 'taxPointDate', label: 'Data impozitării', kind: 'date' } as const]),
    { key: 'currency', label: 'Monedă', kind: 'text' },
    { key: 'commissionAmount', label: 'Comision', kind: 'amount' },
    { key: 'amount', label: report ? 'Venit brut (înainte de comision)' : 'Total servicii facturate', kind: 'amount' },
    ...(report ? [{ key: 'withheldTax', label: 'Reținere la sursă', kind: 'amount' } as const] : []),
    ...(report ? [{ key: 'cashAmount', label: 'Venit numerar', kind: 'amount' } as const] : []),
  ]
}

/** Etichetele componentelor raportului Bolt, ca pe server (`ReportComponents`). */
const FARE_TOTAL = 'Total tarif curse'
const OTHER_INCOME_TOTAL = 'Total alte venituri'
const CUSTOMER_REFUNDS = 'Rambursări clienți'
const COMPONENT_LABELS = [FARE_TOTAL, OTHER_INCOME_TOTAL, CUSTOMER_REFUNDS]

/** Cota standard de TVA, Codul fiscal art. 291 alin. (1). D301-ul îl calculează serverul; aici e doar afișarea. */
const VAT_RATE = 0.21
/** Convenția România–Estonia, art. 12 alin. (2): cel mult 2% din comision. */
const BOLT_WITHHOLDING_RATE = 0.02

const round2 = (value: number) => Math.round(value * 100) / 100

const componentOf = (fields: ExtractedFields, label: string) =>
  fields.otherAmounts.find((item) => item.label.toLowerCase() === label.toLowerCase())?.amount ?? null

/**
 * Calculul lunii din raport, pe rânduri: de la brut la net și la suma care trebuie să intre în
 * bancă. Brutul e TOTAL-ul de tarif din raport (art. 68 alin. (2) lit. a)); comisionul și TVA-ul
 * plătit pe D301 sunt cheltuieli; impozitul de 2% e al Bolt, reținut din comision. „Alte venituri”
 * intră în venit doar dacă apar în decontul din bancă.
 */
function ReportCalculation({ fields, bolt }: { fields: ExtractedFields; bolt: boolean }) {
  if (fields.amount === null || fields.commissionAmount === null) return null

  const currency = fields.currency
  const gross = fields.amount
  const otherIncome = Math.abs(componentOf(fields, OTHER_INCOME_TOTAL) ?? 0)
  const refunds = Math.abs(componentOf(fields, CUSTOMER_REFUNDS) ?? 0)
  const cash = fields.cashAmount ?? 0
  const commission = Math.abs(fields.commissionAmount)
  const vat = round2(commission * VAT_RATE)
  const withholding = round2(commission * BOLT_WITHHOLDING_RATE)
  const returned = bolt ? Math.abs(fields.withheldTax ?? 0) : 0
  const online = round2(gross - cash - refunds)

  const rows: [string, number, boolean?][] = [
    ['Venit brut', gross, true],
    ['Numerar', cash],
    ...(refunds > 0 ? [['Rambursări clienți', -refunds] as [string, number]] : []),
    ['Online', online],
    ['Comision', -commission],
    ['TVA taxare inversă 21% (D301)', -vat],
    ['Net după comision și TVA', round2(gross - refunds - commission - vat), true],
    ...(bolt ? [['Impozit nerezidenți 2% (D100)', withholding] as [string, number]] : []),
    ...(bolt ? [['Returnat de Bolt pentru D100', returned] as [string, number]] : []),
    ['Plată așteptată în bancă', round2(online - commission + returned), true],
    ...(otherIncome > 0 ? [['Alte venituri, dacă apar în bancă', otherIncome] as [string, number]] : []),
  ]

  return (
    <div className="ac-review__calc">
      <h3 className="ac-cardtitle">Calculul lunii</h3>
      {rows.map(([label, value, strong]) => (
        <div key={label} className={`ac-review__calcrow${strong ? ' is-strong' : ''}`}>
          <span>{label}</span>
          <span className="ac-num">{formatMoney(value, currency)}</span>
        </div>
      ))}
    </div>
  )
}

function displayValue(spec: FieldSpec, fields: ExtractedFields): string {
  const value = fields[spec.key]
  if (value === null || value === undefined || value === '') return EMPTY
  if (spec.kind === 'date') return formatDate(String(value))
  if (spec.kind === 'amount') return formatMoney(Number(value), fields.currency)
  return String(value)
}

function draftValue(spec: FieldSpec, fields: ExtractedFields): string {
  const value = fields[spec.key]
  if (value === null || value === undefined) return ''
  return spec.kind === 'amount' ? formatAmount(Number(value)) : String(value)
}

/**
 * F2: ecranul de verificare. Stânga, PDF-ul original; dreapta, ce a citit RIDElance, verificările
 * și acțiunile. Hover sau focus pe un câmp evidențiază fragmentul sursă în PDF.
 */
export function DocumentReviewDialog({
  documentId,
  readOnly,
  onClose,
  onChanged,
}: {
  documentId: string
  readOnly: boolean
  onClose: () => void
  onChanged: () => void
}) {
  const nav = useAccountingNav()
  const { busy, run } = useAction()
  const detail = useApi(() => accountingApi.documents.get(documentId), [documentId])
  const file = useApi(() => accountingApi.documents.getFile(documentId), [documentId])
  const [activeField, setActiveField] = useState<EditableKey | null>(null)
  const [pdfText, setPdfText] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Partial<Record<EditableKey, string>>>({})
  const [reason, setReason] = useState('')

  const doc = detail.data
  const reloadDetail = detail.reload

  // Documentul încă se citește: întrebăm din nou până apare rezultatul.
  useEffect(() => {
    if (doc?.status !== 'EXTRACTING' && doc?.status !== 'UPLOADED') return
    const timer = window.setTimeout(reloadDetail, POLL_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [doc, reloadDetail])

  const extraction = doc?.extraction ?? null
  const specs = doc ? fieldSpecs(doc) : []
  const snippets = extraction?.sourceSnippets ?? {}
  const locked = doc?.status === 'LOCKED'
  const canEdit = !readOnly && !locked && extraction !== null && doc?.status !== 'EXTRACTING'
  const failedChecks = doc?.checks.filter((check) => !check.passed) ?? []
  const canConfirm = !readOnly && doc?.status === 'PENDING_CONFIRMATION' && failedChecks.length === 0

  const snippetFound = (key: EditableKey) => {
    const snippet = snippets[key]
    if (!snippet || pdfText === null) return true
    return pdfText.includes(normalizeForSearch(snippet))
  }

  const startEditing = () => {
    if (!extraction) return
    setDraft(Object.fromEntries(specs.map((spec) => [spec.key, draftValue(spec, extraction.fields)])))
    setReason('')
    setEditing(true)
  }

  const changes = (): { fields: Partial<ExtractedFields>; invalid: string[] } => {
    const fields: Partial<Record<EditableKey, string | number | null>> = {}
    const invalid: string[] = []
    if (!extraction) return { fields: {}, invalid }
    for (const spec of specs) {
      const text = (draft[spec.key] ?? '').trim()
      if (text === draftValue(spec, extraction.fields)) continue
      if (spec.kind === 'amount') {
        const amount = text === '' ? null : parseAmount(text)
        if (text !== '' && amount === null) invalid.push(spec.label)
        else fields[spec.key] = amount
      } else {
        fields[spec.key] = text === '' ? null : spec.key === 'supplierVatId' || spec.key === 'supplierCountry' || spec.key === 'currency' ? text.toUpperCase() : text
      }
    }
    return { fields: fields as Partial<ExtractedFields>, invalid }
  }

  const pending = editing ? changes() : { fields: {}, invalid: [] }
  const hasChanges = Object.keys(pending.fields).length > 0

  const save = () =>
    run(
      'save',
      async () => {
        await accountingApi.documents.updateExtraction(documentId, { fields: pending.fields, reason: reason.trim() })
        setEditing(false)
        reloadDetail()
        onChanged()
      },
      'Modificările au fost salvate; verificările au fost refăcute.',
    )

  const confirm = () =>
    run(
      'confirm',
      async () => {
        await accountingApi.documents.confirm(documentId)
        reloadDetail()
        onChanged()
      },
      'Document confirmat.',
    )

  const retry = () =>
    run('retry', async () => {
      await accountingApi.documents.retry(documentId)
      reloadDetail()
      onChanged()
    })

  const title = doc
    ? `${PLATFORM_DOCUMENT_TYPE_LABEL[doc.documentType]}${doc.platform ? ` ${PLATFORM_LABEL[doc.platform]}` : ''} · ${formatPeriod(doc.period)}`
    : 'Document'

  return (
    <Dialog
      open
      onClose={onClose}
      width={1500}
      title={
        <span className="ac-review__title">
          <span className="ac-ellipsis">{title}</span>
          {doc && <AccountingBadge descriptor={PLATFORM_DOCUMENT_STATUS[doc.status]} />}
        </span>
      }
      subtitle={doc?.fileName}
    >
      <div className="ac-review">
        {detail.error && !doc && (
          <div className="ac-review__pad">
            <ErrorBlock message={detail.error} onRetry={detail.reload} />
          </div>
        )}

        {doc && (
          <div className="ac-review__split">
            <div className="ac-review__pdf">
              {file.data ? (
                <PdfViewer file={file.data} highlight={activeField ? (snippets[activeField] ?? null) : null} onText={(text) => setPdfText(normalizeForSearch(text))} />
              ) : file.error ? (
                <div className="ac-review__pad">
                  <ErrorBlock message={file.error} onRetry={file.reload} />
                </div>
              ) : (
                <div className="ac-loading" style={{ flex: 1 }}>
                  <Spinner />
                </div>
              )}
            </div>

            <div className="ac-review__side">
              {locked && doc.lockedReason && <Note tone="accent">Document blocat: {doc.lockedReason}</Note>}
              {doc.status === 'EXTRACTING' && (
                <Note tone="accent">
                  <span className="ac-row" style={{ gap: 8 }}>
                    <Spinner size="sm" /> RIDElance citește documentul…
                  </span>
                </Note>
              )}
              {doc.status === 'EXTRACTION_FAILED' && (
                <>
                  <Note tone="neg">
                    <span style={{ overflowWrap: 'anywhere' }}>{doc.extractionError ?? 'Citirea a eșuat.'}</span>
                  </Note>
                  {!readOnly && (
                    <div>
                      <Button variant="primary" disabled={busy !== null} loading={busy === 'retry'} onClick={retry}>
                        Citește din nou
                      </Button>
                    </div>
                  )}
                </>
              )}

              {extraction && (
                <div className="ac-stack ac-stack--sm">
                  <div className="ac-row ac-row--between">
                    <h3 className="ac-cardtitle">RIDElance a citit documentul:</h3>
                    {extraction.modelConfidence !== null && <span className="ac-caption">Încredere {Math.round(extraction.modelConfidence * 100)}%</span>}
                  </div>
                  {specs.map((spec) => {
                    const manual = extraction.manuallyEditedFields.includes(spec.key)
                    const found = snippetFound(spec.key)
                    const invalid = pending.invalid.includes(spec.label)
                    return (
                      <div
                        key={spec.key}
                        tabIndex={editing ? -1 : 0}
                        className={`ac-review__field${activeField === spec.key ? ' is-active' : ''}`}
                        onMouseEnter={() => setActiveField(spec.key)}
                        onMouseLeave={() => setActiveField(null)}
                        onFocus={() => setActiveField(spec.key)}
                        onBlur={() => setActiveField(null)}
                      >
                        {editing ? (
                          <TextInput
                            label={spec.label}
                            type={spec.kind === 'date' ? 'date' : 'text'}
                            value={draft[spec.key] ?? ''}
                            onChange={(value) => setDraft((current) => ({ ...current, [spec.key]: value }))}
                            error={invalid ? 'Sumă invalidă' : undefined}
                          />
                        ) : (
                          <div className="ac-row ac-row--between" style={{ flexWrap: 'nowrap' }}>
                            <div style={{ minWidth: 0 }}>
                              <span className="ac-caption">{spec.label}</span>
                              <div className="ac-review__value">{displayValue(spec, extraction.fields)}</div>
                            </div>
                            <div className="ac-row" style={{ gap: 4, flexShrink: 0 }}>
                              {manual && <Chip label="modificat manual" />}
                              {!found && !manual && (
                                <span title="Fragmentul sursă nu a fost găsit în PDF.">
                                  <Chip
                                    tone="warn"
                                    outline
                                    label={
                                      <>
                                        <LuSearchX aria-hidden /> sursă negăsită
                                      </>
                                    }
                                  />
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {!editing && extraction.fields.otherAmounts.some((item) => !COMPONENT_LABELS.includes(item.label)) && (
                    <p className="ac-muted">
                      Alte sume:{' '}
                      {extraction.fields.otherAmounts
                        .filter((item) => !COMPONENT_LABELS.includes(item.label))
                        .map((item) => `${item.label} ${formatMoney(item.amount, extraction.fields.currency)}`)
                        .join(' · ')}
                    </p>
                  )}
                  {!editing && doc.documentType === 'PLATFORM_REPORT' && (
                    <>
                      <hr className="ac-divider" />
                      <ReportCalculation fields={extraction.fields} bolt={doc.platform === 'BOLT'} />
                    </>
                  )}
                </div>
              )}

              {editing && (
                <Field label="Motivul modificării (obligatoriu)" htmlFor="ac-review-reason">
                  <Textarea id="ac-review-reason" value={reason} onChange={(event) => setReason(event.target.value)} rows={2} />
                </Field>
              )}

              <div className="ac-row">
                {editing ? (
                  <>
                    <Button
                      variant="primary"
                      disabled={!hasChanges || !reason.trim() || pending.invalid.length > 0 || busy !== null}
                      loading={busy === 'save'}
                      onClick={save}
                    >
                      Salvează
                    </Button>
                    <Button onClick={() => setEditing(false)} disabled={busy !== null}>
                      Renunță
                    </Button>
                  </>
                ) : (
                  <>
                    {doc.status !== 'EXTRACTION_FAILED' && (
                      <span title={failedChecks.length > 0 ? 'Rezolvă întâi verificările picate.' : undefined}>
                        <Button variant="primary" disabled={!canConfirm || busy !== null} loading={busy === 'confirm'} onClick={confirm}>
                          Confirmă
                        </Button>
                      </span>
                    )}
                    {canEdit && <Button onClick={startEditing}>Modifică</Button>}
                  </>
                )}
              </div>

              {doc.checks.length > 0 && (
                <>
                  <hr className="ac-divider" />
                  <div className="ac-stack ac-stack--sm">
                    <h3 className="ac-cardtitle">Verificări</h3>
                    {doc.checks.map((check) => (
                      <div key={check.code} className="ac-review__check">
                        {check.passed && check.warning ? (
                          <LuCircleAlert className="ac-review__icon" style={{ color: 'var(--warn)' }} aria-label="De văzut" />
                        ) : check.passed ? (
                          <LuCircleCheck className="ac-review__icon" style={{ color: 'var(--pos)' }} aria-label="Trecută" />
                        ) : (
                          <LuCircleX className="ac-review__icon" style={{ color: 'var(--neg)' }} aria-label="Picată" />
                        )}
                        <div className="ac-stack ac-stack--sm" style={{ minWidth: 0 }}>
                          <strong>{DOCUMENT_CHECK_LABEL[check.code]}</strong>
                          <span className="ac-muted">{check.message}</span>
                          {check.action === 'ADD_SUPPLIER' && !check.passed && (
                            <div>
                              <Button
                                size="sm"
                                onClick={() =>
                                  nav.openRules({
                                    vatId: extraction?.fields.supplierVatId ?? undefined,
                                    country: extraction?.fields.supplierCountry ?? undefined,
                                    supplierName: extraction?.fields.supplierName ?? undefined,
                                  })
                                }
                              >
                                Adaugă în registrul de furnizori
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <hr className="ac-divider" />
              <div className="ac-stack ac-stack--sm">
                <h3 className="ac-cardtitle">Inclus în</h3>
                {doc.includedIn.length === 0 ? (
                  <span className="ac-muted">Încă în nicio declarație.</span>
                ) : (
                  doc.includedIn.map((item) => (
                    <div key={item.versionId} className="ac-row">
                      <button type="button" className="ac-linkbtn" onClick={() => nav.openPfa(doc.pfaId, 'declaratii', { luna: item.period })}>
                        {item.type} · {formatPeriod(item.period)} · v{item.versionNo}
                        {item.kind === 'RECTIFICATIVE' ? ' (rectificativă)' : ''}
                      </button>
                      <AccountingBadge descriptor={DECLARATION_STATUS[item.status]} />
                    </div>
                  ))
                )}
              </div>

              <span className="ac-caption">
                Încărcat de {doc.uploadedBy.name} la {formatDateTime(doc.uploadedAt)}
                {doc.reviewedBy && ` · confirmat de ${doc.reviewedBy.name} la ${formatDateTime(doc.reviewedAt)}`}
              </span>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
