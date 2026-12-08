import { useEffect, useState, type ReactNode } from 'react'
import { LuChevronDown, LuPiggyBank } from 'react-icons/lu'

import { Badge, Button, IconButton, Note, Skeleton, Spinner } from '../../components/dashboard/pfa-ui'
import '../accounting/ui/accounting.css'

import {
  estimatedTaxesService,
  type EstimatedTaxComponent,
  type EstimatedTaxes,
  type TaxStatus,
} from '../../services/estimatedTaxes.service'
import { FISCAL_PROFILE_CHANGED, currentTaxYear, type FiscalProfileMode } from '../../services/fiscalProfile.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { TaxColumns } from './TaxColumns'
import { TaxPaymentsPanel } from './TaxPaymentsPanel'
import { COMPONENT_LABEL, accountantCompletes, formatLei, formatWholeLei, reasonText } from './texts'

interface Props {
  mode: FiscalProfileMode
  pfaId?: string
  /** Deschide profilul fiscal (PFA) — CTA-ul pentru „Avem nevoie de o informație”. */
  onEditProfile?: () => void
  /** Duce la chatul cu contabilul — CTA-ul pentru date lipsă. */
  onContactAccountant?: () => void
  /**
   * Umple înălțimea celulei în care stă (grila de pe Acasă, lângă profitul real). Implicit nu: pe
   * „Taxe & declarații” cardul stă sub un titlu, iar cu înălțimea părintelui ieșea din chenar exact
   * cât ocupă titlul.
   */
  fill?: boolean
}

const POLL_MS = 5000

/**
 * „Cât să pui deoparte” (spec taxe §11.2): recomandarea săptămânală, totalul, componentele cu
 * statusul lor, pe Acasă și în Taxe estimate.
 *
 * În fișa PFA din admin și contabilitate e „Taxe la zi”: serverul trimite acolo cifrele din documente și
 * registre, fără API-ul platformelor și fără proiecție până la sfârșitul anului.
 */
export function EstimatedTaxesCard({ mode, pfaId, onEditProfile, onContactAccountant, fill = false }: Props) {
  const taxYear = currentTaxYear()
  const isStaff = mode !== 'pfa'
  const [data, setData] = useState<EstimatedTaxes | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false
    estimatedTaxesService
      .get(mode, taxYear, pfaId)
      .then((loaded) => {
        if (cancelled) return
        setData(loaded)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err, 'Nu am putut încărca taxele estimate.'))
      })
    return () => {
      cancelled = true
    }
  }, [mode, taxYear, pfaId, reloadToken])

  // Cât motorul calculează, citim din nou: rezultatul apare fără refresh.
  const calculating = data?.status === 'CALCULATING' || data?.stale === true
  useEffect(() => {
    if (!calculating) return undefined
    const timer = window.setTimeout(() => setReloadToken((t) => t + 1), POLL_MS)
    return () => window.clearTimeout(timer)
  }, [calculating, data])

  // Profilul editat în formular: rezultatele vechi nu mai sunt actuale.
  useEffect(() => {
    const reload = () => setReloadToken((t) => t + 1)
    window.addEventListener(FISCAL_PROFILE_CHANGED, reload)
    return () => window.removeEventListener(FISCAL_PROFILE_CHANGED, reload)
  }, [])

  const run = async (action: () => Promise<EstimatedTaxes>) => {
    try {
      setData(await action())
      setError(null)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut salva.'))
    }
  }

  const recalculate = () => run(() => estimatedTaxesService.recalculate(mode, taxYear, pfaId))

  if (!data && !error) {
    return (
      <CardShell fill={fill}>
        <div className="ac-stack ac-stack--sm">
          <Skeleton h={28} w="45%" />
          <Skeleton h={64} r={8} style={{ margin: '8px 0' }} />
          <Skeleton />
          <Skeleton />
        </div>
      </CardShell>
    )
  }

  if (data?.locked) {
    return isStaff ? (
      <CardShell fill={fill}>
        <Title staff />
        <p className="ac-muted et-mt-sm">Taxele apar după ce PFA-ul își confirmă profilul fiscal.</p>
      </CardShell>
    ) : null
  }

  const reserve = data?.reserve ?? null
  const components = data?.components ?? []
  const partial = reserve?.status === 'PARTIAL'
  // Calculul pe două coloane; un răspuns parțial (o componentă lipsă) rămâne pe lista de componente.
  const columns = !isStaff && data?.toDate?.total != null && data.fullYear?.total != null ? { toDate: data.toDate, fullYear: data.fullYear } : null
  const hasAmount = reserve && (reserve.status === 'ESTIMATED' || reserve.status === 'PARTIAL') && reserve.total != null

  return (
    <CardShell fill={fill}>
      <div className="ac-row">
        <Title staff={isStaff} />
        {partial && <Badge tone="warn">Parțial</Badge>}
      </div>

      {error && (
        <div className="et-mt">
          <Note tone="neg">{error}</Note>
        </div>
      )}

      {!isStaff && !columns && <span className="ac-caption et-mt-sm">Estimare pentru anul {taxYear}, pe baza datelor fiscale disponibile.</span>}

      {/* ── Recomandarea ── */}
      <div className="et-mt" aria-live="polite">
        {calculating ? (
          <div className="ac-row" style={{ padding: '8px 0' }}>
            <Spinner size="sm" />
            <span className="ac-muted">Calculăm estimările cu datele cele mai noi…</span>
          </div>
        ) : hasAmount ? (
          <>
            <span className="et-label">{isStaff ? 'De plătit' : columns ? 'Taxe la ce ai încasat până azi' : 'Pune deoparte săptămâna aceasta'}</span>
            <div className="et-amount" data-testid={isStaff ? 'due-amount' : columns ? 'taxes-to-date' : 'weekly-amount'}>
              {formatLei((isStaff ? reserve!.total : columns ? columns.toDate.total : reserve!.weekly) ?? 0)}
            </div>
            {!isStaff && !columns && (
              <p className="ac-muted et-mt-xs">
                Total de pus deoparte: <strong>{formatLei(reserve!.total ?? 0)}</strong>
              </p>
            )}
            {partial && reserve!.missing.length > 0 && (
              <p className="et-warn et-mt-xs">Lipsește: {reserve!.missing.map((m) => COMPONENT_LABEL[m] ?? m).join(', ')}. Suma nu e completă.</p>
            )}
          </>
        ) : (
          <StatusBlock
            status={reserve?.status ?? 'ERROR'}
            reasonCode={reserve?.reasonCode ?? components.find((c) => c.reasonCode)?.reasonCode ?? null}
            missing={components.find((c) => c.missingInputs.length > 0)?.missingInputs ?? []}
            taxYear={taxYear}
            onEditProfile={isStaff ? undefined : onEditProfile}
            onContactAccountant={isStaff ? undefined : onContactAccountant}
            onRetry={() => void recalculate()}
          />
        )}
      </div>

      {!calculating && data?.warnings?.includes('CAS_THRESHOLD_NEAR') && (
        <div className="et-mt">
          <Note tone="warn">Venitul tău se apropie de un plafon CAS. Suma de pus deoparte poate crește.</Note>
        </div>
      )}

      {columns && !calculating && (
        <>
          <TaxColumns toDate={columns.toDate} fullYear={columns.fullYear} />
          <p className="ac-muted et-mt-sm">
            Ca să strângi anul întreg până la 31 decembrie: <strong data-testid="weekly-amount">{formatLei(reserve?.weekly ?? 0)}</strong> pe săptămână.
          </p>
        </>
      )}

      {/* ── Componentele ── */}
      {!columns && (
        <ul className="et-components">
          {components.map((component) => (
            <ComponentRow
              key={component.component}
              component={component}
              calculating={calculating}
              taxYear={taxYear}
              showBreakdown={isStaff}
              onEditProfile={isStaff ? undefined : onEditProfile}
            />
          ))}
        </ul>
      )}

      {!calculating && data?.thresholds && <ThresholdsBlock thresholds={data.thresholds} taxYear={taxYear} />}

      {/* Plățile înregistrate de contabil se scad din total — spunem asta doar când există. */}
      {!calculating && reserve && reserve.recordedTaxPayments > 0 && (
        <p className="ac-muted et-mt-lg">
          Am scăzut ce ai plătit deja în {taxYear}: {formatLei(reserve.recordedTaxPayments)}.
        </p>
      )}

      {isStaff && data && <StaffDetails data={data} />}
      {isStaff && pfaId && <TaxPaymentsPanel pfaId={pfaId} taxYear={taxYear} onChanged={() => setReloadToken((t) => t + 1)} />}
    </CardShell>
  )
}

function CardShell({ children, fill }: { children: ReactNode; fill: boolean }) {
  return (
    <section className="ac-card et-card" aria-labelledby="estimated-taxes-title" data-testid="estimated-taxes-card" style={fill ? { height: '100%' } : undefined}>
      {children}
    </section>
  )
}

function Title({ staff = false }: { staff?: boolean }) {
  return (
    <div className="ac-row">
      <span className="et-icon" aria-hidden>
        <LuPiggyBank />
      </span>
      <h2 id="estimated-taxes-title" className="ac-cardtitle">
        {staff ? 'Taxe la zi' : 'Cât să pui deoparte'}
      </h2>
    </div>
  )
}

function StatusBlock({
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

  if (status === 'RULE_UNAVAILABLE') {
    return <Note tone="accent">Estimările nu sunt încă disponibile pentru {taxYear}.</Note>
  }

  const clarification = status === 'REQUIRES_CLARIFICATION'
  // Ce completează contabilul nu se rezolvă din profil: PFA-ul îi scrie contabilului.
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
        action && (
          <Button size="sm" onClick={action.onClick}>
            {action.label}
          </Button>
        )
      }
    >
      {reasonText(reasonCode, missing, taxYear)}
    </Note>
  )
}

function ComponentRow({
  component,
  calculating,
  taxYear,
  showBreakdown,
  onEditProfile,
}: {
  component: EstimatedTaxComponent
  calculating: boolean
  taxYear: number
  showBreakdown: boolean
  onEditProfile?: () => void
}) {
  const [open, setOpen] = useState(false)
  const label = COMPONENT_LABEL[component.component] ?? component.component

  let value: ReactNode
  if (component.status === 'NOT_CONFIGURED') {
    value = <span className="ac-muted">Calcul indisponibil</span>
  } else if (calculating || component.status === 'CALCULATING') {
    value = <Skeleton w={72} />
  } else if (component.status === 'ESTIMATED') {
    value = <strong className="ac-num">{formatLei(component.amount ?? 0)}</strong>
  } else if (component.status === 'REQUIRES_CLARIFICATION') {
    value =
      onEditProfile && !accountantCompletes(component.reasonCode, component.missingInputs) ? (
        <Button size="sm" variant="link" onClick={onEditProfile}>
          Avem nevoie de o informație
        </Button>
      ) : (
        <span className="et-info">De clarificat</span>
      )
  } else if (component.status === 'RULE_UNAVAILABLE') {
    value = <span className="ac-muted">Indisponibil pentru acest an</span>
  } else if (component.status === 'ERROR') {
    value = <span className="ac-neg">Nu am putut calcula</span>
  } else {
    value = <span className="et-warn">Date insuficiente</span>
  }

  const detail = !calculating && component.reasonCode && component.status !== 'ESTIMATED' ? reasonText(component.reasonCode, component.missingInputs, taxYear) : null
  const expandable = showBreakdown && component.breakdown && Object.keys(component.breakdown).length > 0

  return (
    <li className="et-component" data-component={component.component}>
      <div className="et-component__row">
        <span className="ac-row" style={{ gap: 4, minWidth: 0 }}>
          <span className="ac-muted">
            {label} <span className="et-dim">· anual</span>
          </span>
          {expandable && (
            <IconButton
              icon={LuChevronDown}
              size="sm"
              label={`Calculul pentru ${label}`}
              aria-expanded={open}
              className={open ? 'et-chevron is-open' : 'et-chevron'}
              onClick={() => setOpen((o) => !o)}
            />
          )}
        </span>
        <span className="et-component__value">{value}</span>
      </div>
      {detail && <span className="ac-caption">{detail}</span>}
      {expandable && open && (
        <dl className="et-breakdown">
          {Object.entries(component.breakdown!).map(([key, raw]) => (
            <div key={key} style={{ display: 'contents' }}>
              <dt>{key}</dt>
              <dd className="ac-num">{raw == null ? '—' : String(raw)}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

/**
 * Plafoanele anului: încasările de până acum față de plafonul de scutire TVA, netul anual
 * estimat față de plafoanele CAS. Doar cifre și bara de progres.
 */
function ThresholdsBlock({ thresholds, taxYear }: { thresholds: NonNullable<EstimatedTaxes['thresholds']>; taxYear: number }) {
  const net = thresholds.netAnnualEstimated
  const rows: { label: string; value: number | null; limit: number }[] = [{ label: 'Plafon TVA', value: thresholds.incomeYtd, limit: thresholds.vatThreshold }]
  if (thresholds.cas12 != null) rows.push({ label: 'Plafon CAS · 12 salarii', value: net, limit: thresholds.cas12 })
  if (thresholds.cas24 != null) rows.push({ label: 'Plafon CAS · 24 salarii', value: net, limit: thresholds.cas24 })

  return (
    <div className="et-mt-lg" data-testid="tax-thresholds">
      <h3 className="et-subtitle">Plafoane {taxYear}</h3>
      <div className="ac-stack ac-stack--sm et-mt-sm">
        {rows.map((row) => {
          const pct = row.value != null && row.limit > 0 ? Math.min(100, (row.value / row.limit) * 100) : 0
          const reached = row.value != null && row.value >= row.limit
          return (
            <div key={row.label}>
              <div className="et-component__row">
                <span className="ac-muted">{row.label}</span>
                <strong className="ac-num">
                  {row.value != null ? formatLei(row.value) : '—'}
                  <span className="et-limit"> / {formatWholeLei(row.limit)}</span>
                </strong>
              </div>
              <div className="p-meter et-mt-xs" role="progressbar" aria-label={row.label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${pct}%`, background: reached ? 'var(--warn)' : undefined }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Pentru admin și contabilitate: cifrele contabile pe care s-a calculat (§11.3). */
function StaffDetails({ data }: { data: EstimatedTaxes }) {
  const accounting = data.accounting
  return (
    <div className="et-mt-lg">
      <hr className="ac-divider" />
      <h3 className="et-subtitle et-mt">Detalii calcul</h3>
      <div className="et-details">
        <Detail label="Versiune reguli" value={data.ruleVersion ?? '—'} />
        <Detail label="Revizie profil" value={data.profileRevision != null ? String(data.profileRevision) : '—'} />
        <Detail label="Date la" value={data.asOf ? new Date(data.asOf).toLocaleDateString('ro-RO') : '—'} />
        {accounting && (
          <>
            <Detail label="Venit brut" value={accounting.grossIncome != null ? formatLei(accounting.grossIncome) : '—'} />
            <Detail label="Cheltuieli deductibile" value={formatLei(accounting.expenses)} />
            <Detail label="Venit net" value={accounting.netIncome != null ? formatLei(accounting.netIncome) : '—'} />
          </>
        )}
      </div>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 0 }}>
      <span className="ac-caption">{label}</span>
      <span className="et-detailvalue">{value}</span>
    </div>
  )
}
