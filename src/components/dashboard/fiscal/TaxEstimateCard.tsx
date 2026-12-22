import { useEffect, useState } from 'react'
import { LuPiggyBank } from 'react-icons/lu'

import { estimatedTaxesService, type EstimatedTaxComponent, type EstimatedTaxes, type EstimatedTaxesColumn, type TaxStatus } from '../../../services/estimatedTaxes.service'
import { FISCAL_PROFILE_CHANGED, currentTaxYear } from '../../../services/fiscalProfile.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { COMPONENT_LABEL, accountantCompletes, formatWholeLei, reasonText } from '../../../shared/fiscal-estimates/texts'
import { Badge, Bar, Button, Card, Money, Note, Skeleton, Spinner } from '../pfa-ui'
import { MonthlyTaxesTable } from './MonthlyTaxesTable'

const POLL_MS = 5000

type AmountKey = Exclude<keyof EstimatedTaxesColumn, 'cassMinimumBase'>
const ANNUAL_ROWS: {
  key: AmountKey
  label: string
  negative?: boolean
  strong?: boolean
}[] = [
  { key: 'cass', label: 'CASS (sănătate)' },
  { key: 'cas', label: 'CAS (pensie)' },
  { key: 'incomeTax', label: 'Impozit pe venit' },
]
const ANNUAL_COMPONENTS = new Set(['CAS', 'CASS', 'INCOME_TAX'])

interface Props {
  onEditProfile?: () => void
  onContactAccountant?: () => void
  /** Pe Acasă: taxele și ultimele luni. Pe pagina de taxe: și încasările, toate lunile și plafoanele. */
  detailed?: boolean
}

/**
 * „Cât să pui deoparte”: taxele anuale (estimate) și cele lunare (reale pe lunile declarate), separat. Aceleași date și aceleași reguli
 * ca vederea staff din `shared/fiscal-estimates`; aici doar în kitul dashboardului.
 */
export function TaxEstimateCard({ onEditProfile, onContactAccountant, detailed = false }: Props) {
  const taxYear = currentTaxYear()
  const [data, setData] = useState<EstimatedTaxes | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    estimatedTaxesService
      .get('pfa', taxYear)
      .then((loaded) => {
        if (cancelled) return
        setData(loaded)
        setError(null)
      })
      .catch((err: unknown) => !cancelled && setError(getErrorMessage(err, 'Nu am putut încărca taxele estimate.')))
    return () => {
      cancelled = true
    }
  }, [taxYear, reloadToken])

  const calculating = data?.status === 'CALCULATING' || data?.stale === true
  useEffect(() => {
    if (!calculating) return undefined
    const timer = window.setTimeout(() => setReloadToken((t) => t + 1), POLL_MS)
    return () => window.clearTimeout(timer)
  }, [calculating, data])

  useEffect(() => {
    const reload = () => setReloadToken((t) => t + 1)
    window.addEventListener(FISCAL_PROFILE_CHANGED, reload)
    return () => window.removeEventListener(FISCAL_PROFILE_CHANGED, reload)
  }, [])

  const recalculate = async () => {
    try {
      setData(await estimatedTaxesService.recalculate('pfa', taxYear))
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut recalcula.'))
    }
  }

  if (!data && !error) {
    return (
      <Card title="Cât să pui deoparte" icon={LuPiggyBank}>
        <div className="p-stack p-stack--sm">
          <Skeleton h={36} w="40%" />
          <Skeleton h={14} />
          <Skeleton h={14} w="80%" />
        </div>
      </Card>
    )
  }
  if (data?.locked) return null

  const reserve = data?.reserve ?? null
  const components = data?.components ?? []
  const partial = reserve?.status === 'PARTIAL'
  const columns = data?.toDate?.total != null && data.fullYear?.total != null ? { toDate: data.toDate, fullYear: data.fullYear } : null
  const hasAmount = !!reserve && (reserve.status === 'ESTIMATED' || reserve.status === 'PARTIAL') && reserve.total != null
  const annualComponents = components.filter((c) => ANNUAL_COMPONENTS.has(c.component))
  const monthlyComponents = components.filter((c) => !ANNUAL_COMPONENTS.has(c.component))
  const monthly = !calculating && data?.monthly?.months.length ? data.monthly : null

  return (
    <div data-testid="estimated-taxes-card" style={{ display: 'grid' }}>
      <Card title="Cât să pui deoparte" icon={LuPiggyBank} meta={taxYear} aside={partial ? <Badge tone="warn">Parțial</Badge> : undefined}>
        <div className="p-stack" aria-live="polite">
          {error && <Note tone="neg">{error}</Note>}

          {calculating ? (
            <div className="p-row p-muted" style={{ gap: 10, padding: '8px 0' }}>
              <Spinner size="sm" />
              Calculăm cu datele cele mai noi…
            </div>
          ) : hasAmount ? (
            <div>
              <div className="p-small p-muted">Pe săptămână, până la 31 dec.</div>
              <div className="p-figure p-figure--lg" data-testid="weekly-amount">
                <Money value={reserve!.weekly ?? 0} />
              </div>
            </div>
          ) : (
            <StatusNote
              status={reserve?.status ?? 'ERROR'}
              reasonCode={reserve?.reasonCode ?? components.find((c) => c.reasonCode)?.reasonCode ?? null}
              missing={components.find((c) => c.missingInputs.length > 0)?.missingInputs ?? []}
              taxYear={taxYear}
              onEditProfile={onEditProfile}
              onContactAccountant={onContactAccountant}
              onRetry={() => void recalculate()}
            />
          )}

          {partial && reserve!.missing.length > 0 && <Note tone="warn">Lipsește: {reserve!.missing.map((m) => COMPONENT_LABEL[m] ?? m).join(', ')}.</Note>}
          {!calculating && data?.warnings?.includes('CAS_THRESHOLD_NEAR') && <Note tone="warn">Te apropii de un plafon CAS. Suma poate crește.</Note>}

          {!calculating && columns && (
            <div className="p-table-wrap" style={{ margin: '0 -16px' }} data-testid="annual-taxes">
              <table className="p-table p-table--compact p-taxtable" data-testid="tax-columns">
                <thead>
                  <tr>
                    <th className="p-taxtable__title">Anuale</th>
                    <th className="p-r">Până azi</th>
                    <th className="p-r">Tot anul</th>
                  </tr>
                </thead>
                <tbody>
                  {(detailed
                    ? ([
                        { key: 'income', label: 'Încasări brute' },
                        {
                          key: 'expenses',
                          label: 'Comision și cheltuieli',
                          negative: true,
                        },
                        { key: 'net', label: 'Net', strong: true },
                        ...ANNUAL_ROWS,
                      ] as {
                        key: AmountKey
                        label: string
                        negative?: boolean
                        strong?: boolean
                      }[])
                    : ANNUAL_ROWS
                  ).map((row) => (
                    <tr key={row.key} data-row={row.key}>
                      <td className={row.strong ? 'p-strong' : 'p-muted'}>{row.label}</td>
                      <td className="p-r">{cell(columns.toDate[row.key], row.negative)}</td>
                      <td className="p-r p-muted">{cell(columns.fullYear[row.key], row.negative)}</td>
                    </tr>
                  ))}
                  <tr className="p-table__total" data-row="annualTotal">
                    <td>Total anuale</td>
                    <td className="p-r">{cell(annualTotal(columns.toDate))}</td>
                    <td className="p-r">{cell(annualTotal(columns.fullYear))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {!columns && annualComponents.length > 0 && <ComponentLines title="Anuale" components={annualComponents} calculating={calculating} testId="annual-taxes" />}

          {detailed && columns?.toDate.cassMinimumBase != null && <p className="p-small p-muted">CASS minim: 10% din {formatWholeLei(columns.toDate.cassMinimumBase)}, oricât ai câștigat.</p>}

          {monthly ? (
            <MonthlyTaxesTable taxes={monthly} taxYear={taxYear} fullYear={detailed ? (columns?.fullYear ?? null) : null} expanded={detailed} />
          ) : (
            monthlyComponents.length > 0 && <ComponentLines title="Lunare" components={monthlyComponents} calculating={calculating} testId="monthly-taxes" />
          )}

          {detailed && !calculating && data?.thresholds && <Thresholds thresholds={data.thresholds} taxYear={taxYear} />}

          {!calculating && reserve && reserve.recordedTaxPayments > 0 && (
            <p className="p-small p-muted">
              Am scăzut ce ai plătit deja în {taxYear}: <Money value={reserve.recordedTaxPayments} />.
            </p>
          )}
        </div>
      </Card>
    </div>
  )
}

function annualTotal(column: EstimatedTaxesColumn): number | null {
  if (column.cas == null || column.cass == null || column.incomeTax == null) return null
  return column.cas + column.cass + column.incomeTax
}

/** Un răspuns parțial (o componentă fără sumă) sau în calcul: componentele grupului, fără coloane. */
function ComponentLines({ title, components, calculating, testId }: { title: string; components: EstimatedTaxComponent[]; calculating: boolean; testId: string }) {
  return (
    <div data-testid={testId}>
      <div className="p-small p-strong">{title}</div>
      <div className="p-lines">
        {components.map((component) => (
          <div key={component.component} data-component={component.component}>
            <span className="p-muted">{COMPONENT_LABEL[component.component] ?? component.component}</span>
            <span>{componentValue(component.status, component.amount, calculating)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function cell(value: number | null | undefined, negative?: boolean) {
  if (value == null) return <span className="p-subtle">—</span>
  return <Money value={negative && value > 0 ? -value : value} />
}

function componentValue(status: TaxStatus, amount: number | null, calculating: boolean) {
  if (calculating || status === 'CALCULATING') return <Skeleton h={14} w={64} />
  if (status === 'ESTIMATED') return <Money value={amount ?? 0} />
  if (status === 'REQUIRES_CLARIFICATION') return <span className="p-accent p-small">De clarificat</span>
  if (status === 'RULE_UNAVAILABLE' || status === 'NOT_CONFIGURED') return <span className="p-subtle p-small">Indisponibil</span>
  if (status === 'ERROR') return <span className="p-neg p-small">Eroare</span>
  return <span className="p-warn p-small">Date insuficiente</span>
}

function StatusNote({
  status,
  reasonCode,
  missing,
  taxYear,
  onEditProfile,
  onContactAccountant,
  onRetry,
}: {
  status: TaxStatus
  reasonCode: string | null
  missing: string[]
  taxYear: number
  onEditProfile?: () => void
  onContactAccountant?: () => void
  onRetry: () => void
}) {
  if (status === 'ERROR') {
    return (
      <Note
        tone="neg"
        actions={
          <Button size="sm" onClick={onRetry}>
            Reîncearcă
          </Button>
        }
      >
        Nu am putut calcula estimările.
      </Note>
    )
  }
  if (status === 'RULE_UNAVAILABLE') return <Note>Estimările nu sunt încă disponibile pentru {taxYear}.</Note>
  const clarification = status === 'REQUIRES_CLARIFICATION'
  const byAccountant = clarification && accountantCompletes(reasonCode, missing)
  const action =
    (byAccountant || !clarification) && onContactAccountant
      ? { label: 'Scrie contabilului', onClick: onContactAccountant }
      : clarification && !byAccountant && onEditProfile
        ? { label: 'Actualizează profilul', onClick: onEditProfile }
        : null
  return (
    <Note
      tone={clarification ? 'accent' : 'warn'}
      title={byAccountant ? 'Așteptăm datele de la contabil' : clarification ? 'Avem nevoie de o informație' : 'Date insuficiente'}
      actions={
        action ? (
          <Button size="sm" onClick={action.onClick}>
            {action.label}
          </Button>
        ) : undefined
      }
    >
      {reasonText(reasonCode, missing, taxYear)}
    </Note>
  )
}

function Thresholds({ thresholds, taxYear }: { thresholds: NonNullable<EstimatedTaxes['thresholds']>; taxYear: number }) {
  const net = thresholds.netAnnualEstimated
  const rows: { label: string; value: number | null; limit: number }[] = [
    {
      label: 'Plafon TVA',
      value: thresholds.incomeYtd,
      limit: thresholds.vatThreshold,
    },
  ]
  if (thresholds.cas12 != null)
    rows.push({
      label: 'CAS · 12 salarii',
      value: net,
      limit: thresholds.cas12,
    })
  if (thresholds.cas24 != null)
    rows.push({
      label: 'CAS · 24 salarii',
      value: net,
      limit: thresholds.cas24,
    })
  return (
    <div className="p-stack p-stack--sm" data-testid="tax-thresholds">
      <div className="p-small p-strong">Plafoane {taxYear}</div>
      {rows.map((row) => {
        const reached = row.value != null && row.value >= row.limit
        return (
          <div key={row.label} className="p-stack p-stack--xs">
            <div className="p-row p-row--between p-small">
              <span className="p-muted">{row.label}</span>
              <span className="p-num">
                {row.value != null ? <Money value={row.value} decimals={0} /> : '—'} <span className="p-subtle">/ {formatWholeLei(row.limit)}</span>
              </span>
            </div>
            <Bar
              parts={[
                {
                  value: Math.min(row.value ?? 0, row.limit),
                  color: reached ? 'var(--warn)' : 'var(--accent)',
                },
                {
                  value: Math.max(0, row.limit - (row.value ?? 0)),
                  color: 'transparent',
                },
              ]}
            />
          </div>
        )
      })}
    </div>
  )
}
