import { useEffect, useMemo, useState } from 'react'
import { LuHistory } from 'react-icons/lu'

import { Badge, Button, Field, Input, Note, Skeleton } from '../../components/dashboard/pfa-ui'
import '../accounting/ui/accounting.css'

import { priorPeriodService, type PriorPeriod, type StaffMode } from '../../services/estimatedTaxes.service'
import { announceFiscalProfileChanged, currentTaxYear } from '../../services/fiscalProfile.service'
import { ROMANIAN_MONTHS } from '../../utils/monthLabels'
import { getErrorMessage } from '../../utils/errorHandler'
import { formatLei } from './texts'

type Draft = Record<number, { income: string; expenses: string }>

function toDraft(period: PriorPeriod): Draft {
  return Object.fromEntries(
    period.months.map((m) => [
      m.month,
      { income: m.income == null ? '' : String(m.income), expenses: m.expenses == null ? '' : String(m.expenses) },
    ]),
  )
}

function parseAmount(value: string): number | null | 'invalid' {
  const trimmed = value.trim().replace(',', '.')
  if (trimmed === '') return null
  const amount = Number(trimmed)
  return Number.isFinite(amount) && amount >= 0 ? amount : 'invalid'
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('ro-RO')
}

/**
 * Veniturile și cheltuielile lunilor de dinainte ca PFA-ul să intre în RIDElance, trecute de
 * contabil sau admin. Până le completează, taxele anului se estimează din media lunilor cunoscute.
 */
export function PriorPeriodPanel({ mode, pfaId }: { mode: StaffMode; pfaId: string }) {
  const taxYear = currentTaxYear()
  const [period, setPeriod] = useState<PriorPeriod | null>(null)
  const [draft, setDraft] = useState<Draft>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    priorPeriodService
      .get(mode, pfaId, taxYear)
      .then((loaded) => {
        if (cancelled) return
        // Un server care nu cunoaște perioada răspunde altfel decât cu lunile ei: panoul spune asta,
        // în loc să cadă și să ia cu el taxele estimate de alături.
        if (!Array.isArray(loaded?.months)) {
          setError('Nu am putut încărca perioada de dinainte de RIDElance.')
          return
        }
        setPeriod(loaded)
        setDraft(toDraft(loaded))
      })
      .catch((err: unknown) => !cancelled && setError(getErrorMessage(err, 'Nu am putut încărca perioada de dinainte de RIDElance.')))
    return () => {
      cancelled = true
    }
  }, [mode, pfaId, taxYear])

  const changes = useMemo(() => {
    if (!period) return []
    return period.months
      .map((m) => ({ month: m, income: parseAmount(draft[m.month]?.income ?? ''), expenses: parseAmount(draft[m.month]?.expenses ?? '') }))
      .filter(({ month, income, expenses }) => income !== month.income || expenses !== month.expenses)
  }, [period, draft])

  const invalid = changes.some((c) => c.income === 'invalid' || c.expenses === 'invalid')
  const filled = period?.months.filter((m) => m.income != null || m.expenses != null).length ?? 0

  const save = async () => {
    if (invalid) {
      setError('Sumele trebuie să fie numere pozitive.')
      return
    }
    setBusy(true)
    setSaved(false)
    try {
      const updated = await priorPeriodService.save(
        mode,
        pfaId,
        taxYear,
        changes.map((c) => ({ month: c.month.month, income: c.income as number | null, expenses: c.expenses as number | null })),
      )
      setPeriod(updated)
      setDraft(toDraft(updated))
      setError(null)
      setSaved(true)
      // Cardul „Cât să pui deoparte” de alături își recitește estimările.
      announceFiscalProfileChanged()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut salva.'))
    } finally {
      setBusy(false)
    }
  }

  const setField = (month: number, field: 'income' | 'expenses', value: string) => {
    setSaved(false)
    setDraft((prev) => ({ ...prev, [month]: { ...(prev[month] ?? { income: '', expenses: '' }), [field]: value } }))
  }

  return (
    <section className="ac-fp" aria-labelledby="prior-period-title" data-testid="prior-period-panel">
      <div className="ac-fp__title">
        <span className="ac-fp__icon" aria-hidden>
          <LuHistory />
        </span>
        <h2 id="prior-period-title">Perioada dinainte de RIDElance · {taxYear}</h2>
        {period && period.months.length > 0 && (
          <Badge tone={filled === period.months.length ? 'pos' : 'warn'}>{`${filled} din ${period.months.length} luni completate`}</Badge>
        )}
      </div>

      {!period && !error && (
        <div className="ac-stack ac-stack--sm" style={{ marginTop: 12 }}>
          <Skeleton h={16} />
          <Skeleton h={120} r={8} />
        </div>
      )}

      {error && (
        <div style={{ marginTop: 12 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      {period && period.months.length === 0 && (
        <p className="ac-text ac-muted" style={{ marginTop: 8 }}>
          Clientul e în RIDElance din tot anul fiscal {taxYear}: nu e nimic de completat.
        </p>
      )}

      {period && period.months.length > 0 && (
        <>
          <p className="ac-text ac-muted" style={{ marginTop: 8 }}>
            {period.joinedOn ? `În RIDElance din ${formatDate(period.joinedOn)}. ` : ''}Lunile fără activitate se trec cu 0.
          </p>

          <ul className="ac-months">
            {period.months.map((m) => {
              const row = draft[m.month] ?? { income: '', expenses: '' }
              const incomeInvalid = parseAmount(row.income) === 'invalid'
              const expensesInvalid = parseAmount(row.expenses) === 'invalid'
              const monthName = ROMANIAN_MONTHS[m.month - 1]
              return (
                <li key={m.month} className="ac-month">
                  <div style={{ minWidth: 0 }}>
                    <span className="ac-name" style={{ fontSize: 13.5 }}>
                      {monthName}
                    </span>
                    {m.joinMonth && <span className="ac-caption">Luna intrării în RIDElance</span>}
                    {(m.platformIncome > 0 || m.platformExpenses > 0) && (
                      <span className="ac-caption">
                        În RIDElance: {formatLei(m.platformIncome)} venit
                        {m.platformExpenses > 0 ? ` · ${formatLei(m.platformExpenses)} cheltuieli` : ''}
                      </span>
                    )}
                  </div>
                  <Field label="Venit brut" htmlFor={`prior-inc-${m.month}`}>
                    <div className="ac-suffix">
                      <Input
                        id={`prior-inc-${m.month}`}
                        inputMode="decimal"
                        aria-label={`Venit brut ${monthName}`}
                        aria-invalid={incomeInvalid || undefined}
                        value={row.income}
                        onChange={(e) => setField(m.month, 'income', e.target.value)}
                      />
                      <span>lei</span>
                    </div>
                  </Field>
                  <Field label="Cheltuieli" htmlFor={`prior-exp-${m.month}`}>
                    <div className="ac-suffix">
                      <Input
                        id={`prior-exp-${m.month}`}
                        inputMode="decimal"
                        aria-label={`Cheltuieli deductibile ${monthName}`}
                        aria-invalid={expensesInvalid || undefined}
                        value={row.expenses}
                        onChange={(e) => setField(m.month, 'expenses', e.target.value)}
                      />
                      <span>lei</span>
                    </div>
                  </Field>
                </li>
              )
            })}
          </ul>

          <div className="ac-row ac-row--lg" style={{ marginTop: 16 }}>
            <Button variant="primary" loading={busy} onClick={() => void save()} disabled={changes.length === 0 || invalid}>
              Salvează și recalculează
            </Button>
            {saved && (
              <span role="status" className="ac-pos" style={{ fontSize: 13.5, fontWeight: 600 }}>
                Salvat. Taxele estimate se recalculează.
              </span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
