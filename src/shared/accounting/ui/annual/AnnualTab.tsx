import { useState, type ReactNode } from 'react'

import { Button, Check, Note } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type {
  AnnualDeclaration,
  AnnualDeclarations,
  AnnualRecord,
  C801,
  C801Status,
  DeclarationSummary,
  NonResidentDecision,
  RentalContract,
} from '../../api/types'
import { formatDate, formatLei } from '../../format'
import { DECLARATION_STATUS, DECLARATION_TYPE_LABEL } from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, Fact, FilePick, LoadingBlock, ReasonDialog, SelectField, TextInput } from '../components'
import { DeclarationCard } from '../declarations/DeclarationCard'
import { useAction } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { YearSelect } from '../registers/registerParts'
import { useApi } from '../useApi'
import { DateField } from '../../../../components/common/DateField'

const C801_LABEL: Record<C801Status, string> = {
  NOT_STARTED: 'Nedepusă',
  FILED_BY_PROVIDER: 'Depusă de furnizor',
  FILED: 'Depusă',
  NUI_RECEIVED: 'NUI primit',
}

/** Anii închiși posibili: de la începutul colaborării până la anul dinaintea lunii curente. */
function yearsOf(startDate: string, currentPeriod: string): number[] {
  const first = Number(startDate.slice(0, 4))
  const last = Math.max(first, Number(currentPeriod.slice(0, 4)) - 1)
  return Array.from({ length: last - first + 1 }, (_, index) => last - index)
}

function Problems({ blockers, review }: { blockers: string[]; review: string[] }) {
  if (blockers.length === 0 && review.length === 0) return null
  return (
    <div className="ac-stack ac-stack--sm">
      {blockers.map((text) => (
        <Note key={text} tone="neg">
          {text}
        </Note>
      ))}
      {review.map((text) => (
        <Note key={text} tone="warn">
          {text}
        </Note>
      ))}
    </div>
  )
}

function Section({ title, row, children }: { title: string; row: AnnualDeclaration<unknown>; children: ReactNode }) {
  return (
    <section className="ac-card" aria-label={title}>
      <div className="ac-stack">
        <div className="ac-row ac-row--between">
          <h2 className="ac-title">{title}</h2>
          <AccountingBadge
            descriptor={
              row.record
                ? DECLARATION_STATUS[row.record.status]
                : row.blockers.length > 0
                  ? { label: 'Blocată', tone: 'error' }
                  : row.ready
                    ? { label: 'Gata de generat', tone: 'success' }
                    : { label: 'Nu se depune', tone: 'neutral' }
            }
          />
        </div>
        <Problems blockers={row.blockers} review={row.review} />
        {children}
      </div>
    </section>
  )
}

function D207Section({ row }: { row: AnnualDeclarations['d207'] }) {
  const model = row.model
  return (
    <Section title={DECLARATION_TYPE_LABEL.D207} row={row}>
      {model.beneficiaries.length === 0 ? (
        <EmptyText>Nicio plată către nerezidenți în an.</EmptyText>
      ) : (
        <div className="ac-tablewrap">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                <th>Beneficiar</th>
                <th>Țară</th>
                <th className="p-r">Venit brut</th>
                <th className="p-r">Scutit</th>
                <th className="p-r">Impozit</th>
                <th className="p-r">În D100</th>
              </tr>
            </thead>
            <tbody>
              {model.beneficiaries.map((item) => (
                <tr key={`${item.taxId}-${item.incomeType}`}>
                  <td>
                    {item.supplierName}
                    <span className="ac-caption">{item.taxId}</span>
                  </td>
                  <td>{item.country}</td>
                  <td className="p-r ac-num">{formatLei(item.grossIncome)}</td>
                  <td className="p-r ac-num">{formatLei(item.exemptIncome)}</td>
                  <td className="p-r ac-num">{formatLei(item.taxWithheld)}</td>
                  <td className={`p-r ac-num${item.declaredInD100 === item.taxWithheld ? '' : ' ac-neg'}`}>{formatLei(item.declaredInD100)}</td>
                </tr>
              ))}
              <tr className="p-table__total">
                <td colSpan={2}>Total</td>
                <td className="p-r ac-num">{formatLei(model.totalGross)}</td>
                <td />
                <td className="p-r ac-num">{formatLei(model.totalTax)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

function D205Section({ row, contracts, onChanged }: { row: NonNullable<AnnualDeclarations['d205']>; contracts: RentalContract[]; onChanged: () => void }) {
  const [paymentFor, setPaymentFor] = useState<RentalContract | null>(null)
  const [date, setDate] = useState('')
  const [amount, setAmount] = useState('')
  return (
    <Section title={DECLARATION_TYPE_LABEL.D205} row={row}>
      <div className="ac-tablewrap">
        <table className="p-table ac-table--dense">
          <thead>
            <tr>
              <th>Proprietar</th>
              <th>Contract</th>
              <th className="p-r">Chirie brută</th>
              <th className="p-r">Impozit reținut</th>
              <th className="p-r">Plăți</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {contracts.map((contract) => {
              const owner = row.model.beneficiaries.find((item) => item.contractNumber === contract.contractNumber)
              return (
                <tr key={contract.id}>
                  <td>
                    {contract.ownerName}
                    <span className="ac-caption">{contract.ownerCnpMasked}</span>
                  </td>
                  <td>
                    {contract.contractNumber} / {formatDate(contract.contractDate)}
                  </td>
                  <td className="p-r ac-num">{formatLei(owner?.grossIncome ?? 0)}</td>
                  <td className="p-r ac-num">{formatLei(owner?.taxWithheld ?? 0)}</td>
                  <td className="p-r ac-num">{owner?.payments ?? 0}</td>
                  <td className="p-r">
                    <Button size="sm" variant="ghost" onClick={() => setPaymentFor(contract)}>
                      Adaugă plată
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ReasonDialog
        open={paymentFor !== null}
        title={`Plată chirie ${paymentFor?.ownerName ?? ''}`}
        showReason={false}
        requireReason={false}
        canSubmit={Boolean(date) && Number(amount) > 0}
        confirmLabel="Adaugă"
        onClose={() => setPaymentFor(null)}
        onSubmit={async () => {
          if (!paymentFor) return
          await accountingApi.annual.addRentPayment(paymentFor.id, { paymentDate: date, grossAmount: Number(amount) })
          setDate('')
          setAmount('')
          onChanged()
        }}
      >
        <DateField label="Data plății" value={date} onChange={(value) => setDate(value)} />
        <TextInput type="number" label="Suma brută (lei)" value={amount} onChange={setAmount} />
      </ReasonDialog>
    </Section>
  )
}

function D212Section({ pfaId, year, row, onChanged }: { pfaId: string; year: number; row: AnnualDeclarations['d212']; onChanged: () => void }) {
  const { busy, run } = useAction()
  const view = row.model
  const [external, setExternal] = useState<'' | 'yes' | 'no'>(view.hasExternalIncome === null ? '' : view.hasExternalIncome ? 'yes' : 'no')
  const [supplement, setSupplement] = useState(view.supplementCompleted)
  const [prefilled, setPrefilled] = useState(view.anafPrefilledNetIncome === null ? '' : String(view.anafPrefilledNetIncome))
  const save = () =>
    run(
      'answers',
      async () => {
        await accountingApi.annual.saveAnswers(pfaId, year, {
          hasExternalIncome: external === '' ? null : external === 'yes',
          supplementCompleted: external === 'yes' && supplement,
          anafPrefilledNetIncome: prefilled === '' ? null : Number(prefilled),
        })
        onChanged()
      },
      'Răspunsurile au fost salvate.',
    )

  return (
    <Section title={DECLARATION_TYPE_LABEL.D212} row={row}>
      <div className="ac-toolbar" style={{ padding: 0 }}>
        <div style={{ minWidth: 260 }}>
          <SelectField
            label="Alte venituri în afara RIDElance"
            value={external}
            onChange={(value: typeof external) => setExternal(value)}
            options={[
              { value: '', label: 'Fără răspuns' },
              { value: 'yes', label: 'Da' },
              { value: 'no', label: 'Nu' },
            ]}
          />
        </div>
        {external === 'yes' && (
          <div style={{ alignSelf: 'center' }}>
            <Check checked={supplement} onChange={setSupplement}>
              Formular suplimentar completat
            </Check>
          </div>
        )}
        <div style={{ minWidth: 260 }}>
          <TextInput type="number" label="Venit net din precompletarea ANAF" value={prefilled} onChange={setPrefilled} />
        </div>
        <Button disabled={busy !== null} onClick={save}>
          Salvează
        </Button>
      </div>
      {view.model && (
        <>
          <div className="ac-row" style={{ gap: 32 }}>
            <Fact label="Venit net">{formatLei(view.model.netIncome)}</Fact>
            <Fact label="CAS">{formatLei(view.model.casDue)}</Fact>
            <Fact label="CASS">{formatLei(view.model.cassDue)}</Fact>
            <Fact label="Impozit">{formatLei(view.model.incomeTaxDue)}</Fact>
            <Fact label="Precompletare ANAF">{view.prefill === 'MATCH' ? 'Egal' : view.prefill === 'NEEDS_REVIEW' ? 'Diferit' : '—'}</Fact>
          </div>
          <div className="ac-tablewrap">
            <table className="p-table ac-table--dense" aria-label={view.formVersion ?? 'D212'}>
              <thead>
                <tr>
                  <th>{view.formVersion}</th>
                  <th className="p-r">Valoare</th>
                </tr>
              </thead>
              <tbody>
                {view.form.map((field) => (
                  <tr key={`${field.section}-${field.label}`}>
                    <td>{field.label}</td>
                    <td className="p-r ac-num">{formatLei(field.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Section>
  )
}

function NonResidentQueue({ pfaId, onChanged }: { pfaId: string; onChanged: () => void }) {
  const queue = useApi(() => accountingApi.annual.listNonResidentDecisions(pfaId, 'NEEDS_LEGAL_CONFIRMATION'), [pfaId])
  const [confirming, setConfirming] = useState<NonResidentDecision | null>(null)
  const items = queue.data ?? []
  if (items.length === 0) return null
  return (
    <section className="ac-card" aria-label="Reguli de nerezident de confirmat">
      <div className="ac-stack">
        <h2 className="ac-title">Reguli de nerezident de confirmat</h2>
        <div className="ac-tablewrap">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                <th>Data plății</th>
                <th>Beneficiar</th>
                <th className="p-r">Venit brut</th>
                <th className="p-r">Cotă</th>
                <th className="p-r">Impozit</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{formatDate(item.paymentDate)}</td>
                  <td>
                    {item.supplierLegalName}
                    <span className="ac-caption">{item.explanation}</span>
                  </td>
                  <td className="p-r ac-num">{formatLei(item.grossIncomeRon)}</td>
                  <td className="p-r ac-num">{item.taxRate}%</td>
                  <td className="p-r ac-num">{formatLei(item.taxDue)}</td>
                  <td className="p-r">
                    <Button size="sm" variant="ghost" onClick={() => setConfirming(item)}>
                      Confirmă
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <ReasonDialog
        open={confirming !== null}
        title={`Confirmă regula pentru ${confirming?.supplierLegalName ?? ''}`}
        reasonLabel="Temeiul confirmării"
        confirmLabel="Confirmă"
        onClose={() => setConfirming(null)}
        onSubmit={async (reason) => {
          if (!confirming) return
          await accountingApi.annual.confirmNonResidentDecision(confirming.id, reason)
          queue.reload()
          onChanged()
        }}
      />
    </section>
  )
}

function C801Card({ pfaId }: { pfaId: string }) {
  const { busy, run } = useAction()
  const c801 = useApi(() => accountingApi.annual.getC801(pfaId).catch(() => null), [pfaId])
  if (!c801.data) return null
  return <C801Form key={`${c801.data.status}-${c801.data.nuiNumber}`} pfaId={pfaId} data={c801.data} busy={busy !== null} run={run} onSaved={c801.reload} />
}

function C801Form({ pfaId, data, busy, run, onSaved }: { pfaId: string; data: C801; busy: boolean; run: ReturnType<typeof useAction>['run']; onSaved: () => void }) {
  const [status, setStatus] = useState<C801Status>(data.status)
  const [plate, setPlate] = useState(data.vehiclePlate ?? '')
  const [nui, setNui] = useState(data.nuiNumber ?? '')
  const [file, setFile] = useState<File | null>(null)
  const save = () =>
    run(
      'c801',
      async () => {
        const documentId = file ? (await accountingApi.pfas.uploadCashEvidence(pfaId, file)).documentId : data.documentId
        await accountingApi.annual.updateC801(pfaId, { status, documentId, nuiNumber: nui || null, vehiclePlate: plate || null })
        onSaved()
      },
      'C801 a fost salvată.',
    )
  return (
    <section className="ac-card" aria-label="C801">
      <div className="ac-stack">
        <div className="ac-row ac-row--between">
          <h2 className="ac-title">C801 – casa de marcat</h2>
          <AccountingBadge descriptor={{ label: C801_LABEL[data.status], tone: data.status === 'NUI_RECEIVED' ? 'success' : data.status === 'NOT_STARTED' ? 'neutral' : 'warning' }} />
        </div>
        <div className="ac-row" style={{ gap: 32 }}>
          <Fact label="CUI">{data.cui ?? '—'}</Fact>
          <Fact label="Tip activitate">{data.activityType ?? '—'}</Fact>
        </div>
        {data.missing.length > 0 && <Note tone="warn">{data.missing.join(', ')}</Note>}
        <div className="ac-toolbar" style={{ padding: 0 }}>
          <div style={{ minWidth: 200 }}>
            <SelectField
              label="Stare"
              value={status}
              onChange={(value: C801Status) => setStatus(value)}
              options={(Object.keys(C801_LABEL) as C801Status[]).map((value) => ({ value, label: C801_LABEL[value] }))}
            />
          </div>
          <TextInput label="Nr. înmatriculare" value={plate} onChange={setPlate} />
          <TextInput label="NUI" value={nui} onChange={setNui} />
          <FilePick label={data.documentId ? 'Document încărcat' : 'Document'} file={file} accept="application/pdf,image/*" onPick={setFile} />
          <Button variant="primary" disabled={busy} onClick={save}>
            Salvează
          </Button>
        </div>
      </div>
    </section>
  )
}

function RentalContractDialog({ pfaId, open, onClose, onCreated }: { pfaId: string; open: boolean; onClose: () => void; onCreated: () => void }) {
  const rules = useApi(() => (open ? accountingApi.annual.rentRules() : Promise.resolve([])), [open])
  const [form, setForm] = useState({ ownerName: '', ownerCnp: '', contractNumber: '', contractDate: '', grossRent: '', paymentFrequency: 'MONTHLY' })
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }))
  const ruleId = rules.data?.[0]?.id ?? ''
  const complete = form.ownerName && /^\d{13}$/.test(form.ownerCnp) && form.contractNumber && form.contractDate && Number(form.grossRent) > 0 && ruleId
  return (
    <ReasonDialog
      open={open}
      title="Contract de chirie"
      showReason={false}
      requireReason={false}
      canSubmit={Boolean(complete)}
      confirmLabel="Adaugă"
      onClose={onClose}
      onSubmit={async () => {
        await accountingApi.annual.createRentalContract(pfaId, { ...form, grossRent: Number(form.grossRent), withholdingRuleId: ruleId })
        onCreated()
      }}
    >
      <TextInput label="Proprietar" value={form.ownerName} onChange={set('ownerName')} />
      <TextInput label="CNP proprietar" value={form.ownerCnp} onChange={set('ownerCnp')} />
      <TextInput label="Nr. contract" value={form.contractNumber} onChange={set('contractNumber')} />
      <DateField label="Data contractului" value={form.contractDate} onChange={set('contractDate')} />
      <TextInput type="number" label="Chirie brută (lei)" value={form.grossRent} onChange={set('grossRent')} />
      <SelectField
        label="Plată"
        value={form.paymentFrequency}
        onChange={set('paymentFrequency')}
        options={[
          { value: 'MONTHLY', label: 'Lunar' },
          { value: 'QUARTERLY', label: 'Trimestrial' },
          { value: 'YEARLY', label: 'Anual' },
        ]}
      />
    </ReasonDialog>
  )
}

/** Declarațiile anuale ale PFA-ului (spec declarații §7 „Admin — anual”). */
export function AnnualTab({ summary }: DossierTabProps) {
  const years = yearsOf(summary.engagement.startDate, summary.currentPeriod)
  const [year, setYear] = useState(years[0])
  const [version, setVersion] = useState(0)
  const [contractOpen, setContractOpen] = useState(false)
  const changed = () => setVersion((value) => value + 1)
  const { busy, run } = useAction()
  const annual = useApi(() => accountingApi.annual.get(summary.id, year), [summary.id, year, version])
  const contracts = useApi(() => accountingApi.annual.listRentalContracts(summary.id), [summary.id, version])
  const readOnly = summary.engagement.status === 'INACTIVE'
  const data = annual.data
  const rows: AnnualDeclaration<unknown>[] = data ? [data.d207, ...(data.d205 ? [data.d205] : []), data.d212] : []
  const canGenerate = rows.some((row) => row.ready && !row.record)

  const summaryOf = (type: AnnualDeclaration<unknown>['type'], record: AnnualRecord): DeclarationSummary => ({
    declarationId: record.declarationId,
    pfaId: summary.id,
    period: String(year),
    type,
    status: record.status,
    amount: record.amount,
    currentVersionId: record.versionId,
    currentVersionNo: record.versionNo,
    currentVersionKind: record.versionNo > 1 ? 'RECTIFICATIVE' : 'INITIAL',
    blockingReasons: [],
  })

  return (
    <div className="ac-stack ac-stack--lg">
      <div className="ac-row ac-row--lg">
        <YearSelect years={years} year={year} onChange={setYear} />
        {!readOnly && (
          <>
            <Button
              variant="primary"
              disabled={!canGenerate || busy !== null}
              onClick={() =>
                run(
                  'generate',
                  async () => {
                    await accountingApi.annual.generate(summary.id, year)
                    changed()
                  },
                  'Declarațiile au fost generate.',
                )
              }
            >
              Generează declarațiile
            </Button>
            <Button variant="ghost" onClick={() => setContractOpen(true)}>
              Contract de chirie
            </Button>
          </>
        )}
      </div>

      {annual.loading && !data && <LoadingBlock />}
      {annual.error && <ErrorBlock message={annual.error} onRetry={annual.reload} />}
      {data && (
        <>
          {data.pendingLegalConfirmations > 0 && <NonResidentQueue key={version} pfaId={summary.id} onChanged={changed} />}
          <D207Section row={data.d207} />
          {data.d205 && <D205Section row={data.d205} contracts={contracts.data ?? []} onChanged={changed} />}
          <D212Section key={`${year}-${version}`} pfaId={summary.id} year={year} row={data.d212} onChanged={changed} />
          {rows.map((row) =>
            row.record ? (
              <DeclarationCard key={row.record.versionId + row.record.status} summary={summaryOf(row.type, row.record)} readOnly={readOnly} onChanged={changed} />
            ) : null,
          )}
        </>
      )}
      <C801Card pfaId={summary.id} />
      <RentalContractDialog
        pfaId={summary.id}
        open={contractOpen}
        onClose={() => setContractOpen(false)}
        onCreated={() => {
          setContractOpen(false)
          changed()
        }}
      />
    </div>
  )
}
