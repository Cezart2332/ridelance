import { useCallback, useEffect, useMemo, useState } from 'react'

import { LuCalculator, LuRotateCcw } from 'react-icons/lu'

import { Badge, Button, Card, Dialog, Field as FormField, Input, Note, Select } from '../../pfa-ui'
import {
  adminTaxParametersService,
  type TaxParametersResponse,
  type TaxParametersValues,
} from '../../../../services/adminTaxParameters.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { SectionSkeleton } from '../../../admin'

/**
 * Plafoanele fiscale ale unui an, editabile de admin: salariul minim, pragurile CAS și CASS și
 * cotele. Implicit sunt cele din fișierul anului (ANAF); ce se salvează aici le înlocuiește
 * până la „Revino la valorile implicite".
 *
 * După salvare, estimările de taxe ale tuturor PFA-urilor se refac singure, iar aceleași valori
 * ajung în rezumatul din dashboard și în notificările de prag.
 */

type Field = keyof TaxParametersValues

interface FieldDef {
  key: Field
  label: string
  /** Câte salarii minime face pragul — pentru explicația de sub câmp și pentru „Recalculează". */
  wages?: number
  percent?: boolean
}

const AMOUNT_FIELDS: FieldDef[] = [
  { key: 'cassMinThreshold', label: 'CASS — plafon minim', wages: 6 },
  { key: 'casThreshold12', label: 'CAS — primul prag', wages: 12 },
  { key: 'casThreshold24', label: 'CAS — al doilea prag', wages: 24 },
  { key: 'cassMaxBase', label: 'CASS — plafon maxim', wages: 72 },
]

const RATE_FIELDS: FieldDef[] = [
  { key: 'casRate', label: 'Cota CAS', percent: true },
  { key: 'cassRate', label: 'Cota CASS', percent: true },
  { key: 'incomeTaxRate', label: 'Impozit pe venit', percent: true },
  { key: 'carriedLossOffsetLimit', label: 'Pierderi reportate', percent: true },
]

type Draft = Record<Field, string>

const lei = (value: number) => `${value.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} lei`

function toDraft(v: TaxParametersValues): Draft {
  const draft = {} as Draft
  for (const key of Object.keys(v) as Field[]) {
    const isRate = RATE_FIELDS.some((f) => f.key === key)
    // Procentele se editează ca procente: 0,25 → „25".
    draft[key] = String(isRate ? Math.round(v[key] * 10000) / 100 : v[key])
  }
  return draft
}

const parse = (raw: string) => Number(raw.replace(/\s/g, '').replace(',', '.'))

function fromDraft(d: Draft): TaxParametersValues | null {
  const values = {} as TaxParametersValues
  for (const key of Object.keys(d) as Field[]) {
    const n = parse(d[key])
    if (!Number.isFinite(n)) return null
    values[key] = RATE_FIELDS.some((f) => f.key === key) ? n / 100 : n
  }
  return values
}

const EMPTY: TaxParametersValues = {
  minWageReference: 0,
  cassMinThreshold: 0,
  casThreshold12: 0,
  casThreshold24: 0,
  cassMaxBase: 0,
  casRate: 0.25,
  cassRate: 0.1,
  incomeTaxRate: 0.1,
  carriedLossOffsetLimit: 0.7,
}

export function TaxParametersPanel() {
  const [year, setYear] = useState<number | null>(null)
  const [data, setData] = useState<TaxParametersResponse | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'save' | 'reset' | null>(null)

  const apply = useCallback((response: TaxParametersResponse) => {
    setData(response)
    setYear(response.taxYear)
    setDraft(toDraft(response.current ?? EMPTY))
  }, [])

  const fail = (err: unknown) => setError(getErrorMessage(err, 'Nu am putut încărca plafoanele fiscale.'))

  /** Alt an: se cere din nou, fără să se piardă pagina. */
  const load = async (target: number) => {
    setLoading(true)
    setError(null)
    setSaved(null)
    try {
      apply(await adminTaxParametersService.get(target))
    } catch (err) {
      fail(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    adminTaxParametersService
      .get()
      .then((response) => !cancelled && apply(response))
      .catch((err: unknown) => !cancelled && setError(getErrorMessage(err, 'Nu am putut încărca plafoanele fiscale.')))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [apply])

  const values = useMemo(() => (draft ? fromDraft(draft) : null), [draft])
  const dirty = useMemo(() => {
    if (!data || !values) return false
    const base = data.current ?? EMPTY
    return (Object.keys(base) as Field[]).some((k) => Math.abs(base[k] - values[k]) > 1e-9)
  }, [data, values])

  const set = (key: Field, raw: string) => {
    setSaved(null)
    setDraft((d) => (d ? { ...d, [key]: raw } : d))
  }

  /** Pragurile legale sunt multipli de salariu minim; schimbarea salariului le mută pe toate. */
  const recalcFromMinWage = () => {
    const wage = parse(draft?.minWageReference ?? '')
    if (!Number.isFinite(wage) || wage <= 0) return
    setSaved(null)
    setDraft((d) => {
      if (!d) return d
      const next = { ...d }
      for (const f of AMOUNT_FIELDS) next[f.key] = String(wage * (f.wages ?? 1))
      return next
    })
  }

  /** Un an fără plafoane pornește de la cele ale anului precedent, nu de la zero. */
  const copyPreviousYear = async () => {
    if (!year) return
    try {
      const previous = await adminTaxParametersService.get(year - 1)
      if (previous.current) setDraft(toDraft(previous.current))
    } catch {
      setError('Nu am găsit plafoanele anului precedent.')
    }
  }

  const save = async () => {
    if (!year || !values) return
    setConfirm(null)
    setSaving(true)
    setError(null)
    try {
      const response = await adminTaxParametersService.save(year, values)
      setData(response)
      setDraft(toDraft(response.current ?? EMPTY))
      setSaved('Plafoanele au fost salvate. Estimările de taxe se recalculează automat în câteva minute.')
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut salva plafoanele.'))
    } finally {
      setSaving(false)
    }
  }

  const reset = async () => {
    if (!year) return
    setConfirm(null)
    setSaving(true)
    setError(null)
    try {
      const response = await adminTaxParametersService.reset(year)
      setData(response)
      setDraft(toDraft(response.current ?? EMPTY))
      setSaved('Am revenit la valorile implicite. Estimările se recalculează automat.')
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut reveni la valorile implicite.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading && !data) {
    return (
      <Card>
        <SectionSkeleton rows={6} />
      </Card>
    )
  }

  if (!data || !draft) {
    return <Note tone="neg">{error ?? 'Nu am putut încărca plafoanele fiscale.'}</Note>
  }

  const wage = parse(draft.minWageReference)
  const defaults = data.defaults

  const renderField = (f: FieldDef) => {
    const current = parse(draft[f.key])
    const def = defaults?.[f.key]
    const defDisplay = def === undefined ? null : f.percent ? `${Math.round(def * 10000) / 100}%` : lei(def)
    const changed = def !== undefined && Number.isFinite(current) && Math.abs((f.percent ? current / 100 : current) - def) > 1e-9
    const multiple = f.wages && Number.isFinite(wage) && wage > 0 ? current / wage : null

    const hints = [
      multiple !== null && Number.isFinite(multiple) ? `= ${Math.round(multiple * 100) / 100} salarii minime` : null,
      changed && defDisplay ? `Implicit: ${defDisplay}` : null,
    ].filter(Boolean)

    return (
      <FormField key={f.key} label={f.label} hint={hints.length > 0 ? hints.join(' · ') : undefined}>
        <div className="p-unitinput">
          <Input
            value={draft[f.key]}
            onChange={(e) => set(f.key, e.target.value)}
            inputMode="decimal"
            disabled={saving}
            className={changed ? 'is-changed' : undefined}
          />
          <span>{f.percent ? '%' : 'lei'}</span>
        </div>
      </FormField>
    )
  }

  return (
    <Card
      title="Plafoane fiscale"
      aside={
        <div className="p-row" style={{ gap: 8 }}>
          <Badge tone={data.isOverridden ? 'accent' : 'neutral'}>
            {data.isOverridden
              ? `Modificat din admin${data.updatedAtUtc ? ` · ${new Date(data.updatedAtUtc).toLocaleDateString('ro-RO')}` : ''}`
              : data.current
                ? 'Valori implicite (ANAF)'
                : 'Fără plafoane'}
          </Badge>
          <div style={{ minWidth: 110 }}>
            <Select
              value={year == null ? '' : String(year)}
              onValueChange={(value) => void load(Number(value))}
              disabled={saving}
              options={data.availableYears.map((y) => ({ value: String(y), label: String(y) }))}
              aria-label="An fiscal"
            />
          </div>
        </div>
      }
    >
      <div className="p-stack" style={{ gap: 20 }}>
        {!data.current && (
          <Note
            actions={
              <Button size="sm" variant="secondary" onClick={() => void copyPreviousYear()}>
                Pornește de la {data.taxYear - 1}
              </Button>
            }
          >
            {data.taxYear} nu are încă plafoane. Până le salvezi, estimările pe {data.taxYear} rămân indisponibile.
          </Note>
        )}

        <div>
          <div className="p-section-label" style={{ marginBottom: 10 }}>
            Salariul minim de referință
          </div>
          <div className="p-row p-row--wrap" style={{ gap: 12, alignItems: 'flex-start' }}>
            <div style={{ flex: 1, maxWidth: 320, minWidth: 220 }}>{renderField({ key: 'minWageReference', label: 'Salariul minim brut' })}</div>
            <Button variant="secondary" icon={LuCalculator} onClick={recalcFromMinWage} disabled={saving || !(wage > 0)} style={{ marginTop: 24 }}>
              Recalculează plafoanele din salariu
            </Button>
          </div>
        </div>

        <div>
          <div className="p-section-label" style={{ marginBottom: 10 }}>
            Plafoane
          </div>
          <div className="p-fields">{AMOUNT_FIELDS.map(renderField)}</div>
        </div>

        <div>
          <div className="p-section-label" style={{ marginBottom: 10 }}>
            Cote
          </div>
          <div className="p-taxrates">{RATE_FIELDS.map(renderField)}</div>
        </div>

        {error && <Note tone="neg">{error}</Note>}
        {saved && <Note tone="pos">{saved}</Note>}

        <div className="p-row p-row--between p-row--wrap" style={{ gap: 12 }}>
          {data.isOverridden && data.defaults ? (
            <Button variant="ghost" icon={LuRotateCcw} onClick={() => setConfirm('reset')} disabled={saving}>
              Revino la valorile implicite
            </Button>
          ) : (
            <span />
          )}
          <div className="p-row" style={{ gap: 12 }}>
            {dirty && (
              <Button variant="ghost" onClick={() => setDraft(toDraft(data.current ?? EMPTY))} disabled={saving}>
                Anulează
              </Button>
            )}
            <Button variant="primary" onClick={() => setConfirm('save')} loading={saving} disabled={saving || !dirty || !values}>
              Salvează plafoanele
            </Button>
          </div>
        </div>
      </div>

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        width={440}
        title={confirm === 'reset' ? `Revii la plafoanele implicite pe ${year}?` : `Salvezi plafoanele pe ${year}?`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Renunță
            </Button>
            <Button variant="primary" onClick={() => void (confirm === 'reset' ? reset() : save())}>{confirm === 'reset' ? 'Revino la implicite' : 'Salvează'}</Button>
          </>
        }
      >
        <p className="p-small p-muted" style={{ margin: 0 }}>
          Taxele estimate ale tuturor PFA-urilor se recalculează cu noile valori.
        </p>
      </Dialog>
    </Card>
  )
}
