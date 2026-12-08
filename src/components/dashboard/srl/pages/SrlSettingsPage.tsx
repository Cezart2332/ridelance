import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import { rentalsService, type RentalDefaults } from '../../../../services/rentals.service'
import { Button, Check, Field, Input, Note, Select, Skeleton, Textarea } from '../../pfa-ui'
import { PageHeader, Panel } from '../../ui'

/**
 * Setările SRL — **doar preferințe operaționale** (spec §3.1).
 *
 * Datele de identitate ale firmei nu mai sunt aici: CUI-ul editabil din două locuri e un mod
 * garantat de a ajunge cu două CUI-uri diferite pe două documente. Au plecat în Profil, iar
 * pagina asta păstrează doar un link către ele.
 *
 * Valorile de aici se **copiază** în fiecare închiriere nouă, nu se citesc la afișare. Ridicarea
 * tarifului standard nu rescrie contractele deja făcute, iar corectarea unei sume într-un contract
 * nu se întoarce aici.
 */

const FUEL_RULES = ['Cel puțin nivelul de la preluare', 'Plin → plin']

/** Perioada minimă, în zile. Textul liber de dinainte nu se putea compara cu nimic. */
const MIN_PERIODS: { value: number | null; label: string }[] = [
  { value: null, label: 'Fără perioadă minimă' },
  { value: 7, label: '1 săptămână' },
  { value: 30, label: '1 lună' },
  { value: 60, label: '2 luni' },
]

/** Lei din bani, ca text de input. Câmpul gol înseamnă „nesetat", nu zero. */
const lei = (bani: number | null): string => (bani == null ? '' : String(bani / 100))
const bani = (value: string): number | null => (value.trim() === '' ? null : Math.round(Number(value) * 100))

export function SrlSettingsPage() {
  const [defaults, setDefaults] = useState<RentalDefaults | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false

    rentalsService
      .getDefaults()
      .then((data) => {
        if (!cancelled) setDefaults(data)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca setările.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="p-stack p-srlpage" style={{ gap: 20 }}>
        <Skeleton h={72} />
        <Skeleton h={340} />
      </div>
    )
  }

  if (error || !defaults) {
    return (
      <div className="p-srlpage">
        <Note tone="neg">{error ?? 'Nu am putut încărca setările.'}</Note>
      </div>
    )
  }

  const settings = defaults

  const update = <K extends keyof RentalDefaults>(key: K, value: RentalDefaults[K]) => {
    setDefaults({ ...settings, [key]: value })
    setSaved(false)
  }

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      // Se reia din răspuns: serverul golește limita de km când bifa e stinsă, iar formularul
      // trebuie să arate ce s-a salvat, nu ce s-a trimis.
      setDefaults(await rentalsService.saveDefaults(settings))
      setSaved(true)
    } catch {
      setError('Nu am putut salva setările.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader
        title="Setări"
        actions={
          <Button variant="primary" onClick={save} loading={saving} disabled={saving}>
            Salvează
          </Button>
        }
      />

      {saved && <Note tone="pos">Setările au fost salvate. Se aplică închirierilor create de acum înainte.</Note>}

      <Panel title="Datele firmei">
        <p className="p-small p-muted" style={{ margin: 0 }}>
          Se editează în{' '}
          <RouterLink to={SRL_PATHS.profile} className="p-link" style={{ fontWeight: 700 }}>
            Profilul firmei
          </RouterLink>
          .
        </p>
      </Panel>

      <Panel title="Valori implicite pentru închiriere">
        <div className="p-fields">
          <Field label="Chirie standard / săptămână (lei)">
            <Input type="number" value={lei(settings.weeklyRentBani)} onChange={(event) => update('weeklyRentBani', bani(event.target.value))} />
          </Field>
          <Field label="Garanție standard (lei)">
            <Input type="number" value={lei(settings.depositBani)} onChange={(event) => update('depositBani', bani(event.target.value))} />
          </Field>
          <Field label="Perioadă minimă">
            <Select
              value={settings.minPeriodDays == null ? '' : String(settings.minPeriodDays)}
              onValueChange={(value) => update('minPeriodDays', value === '' ? null : Number(value))}
              options={MIN_PERIODS.map((period) => ({ value: period.value == null ? '' : String(period.value), label: period.label }))}
              aria-label="Perioadă minimă"
            />
          </Field>
          <Field label="Regulă combustibil / energie">
            <Select
              value={settings.fuelRule ?? ''}
              onValueChange={(value) => update('fuelRule', value || null)}
              options={[{ value: '', label: 'Fără regulă' }, ...FUEL_RULES.map((rule) => ({ value: rule, label: rule }))]}
              aria-label="Regulă combustibil / energie"
            />
          </Field>
        </div>

        {/* Bifa și cifrele stau împreună: „cu limită" fără număr de km nu spune nimic, iar cifrele
            fără bifă rămân în formular fără să se aplice vreodată. */}
        <div style={{ marginTop: 16 }}>
          <Check
            checked={settings.hasKmLimit}
            onChange={(next) => {
              setDefaults({
                ...settings,
                hasKmLimit: next,
                mileageLimit: next ? settings.mileageLimit : null,
              })
              setSaved(false)
            }}
          >
            <strong>Închirierile pornesc cu limită de kilometri</strong>
          </Check>

          {settings.hasKmLimit && (
            <div className="p-fields" style={{ marginTop: 12 }}>
              <Field label="Km incluși">
                <Input
                  type="number"
                  value={settings.mileageLimit ?? ''}
                  onChange={(event) => update('mileageLimit', event.target.value === '' ? null : Number(event.target.value))}
                />
              </Field>
              <Field label="Cost km extra (lei)">
                <Input type="number" value={lei(settings.extraKmCostBani)} onChange={(event) => update('extraKmCostBani', bani(event.target.value))} />
              </Field>
            </div>
          )}
        </div>

        <div style={{ marginTop: 16 }}>
          <Field label="Condiții implicite">
            <Textarea value={settings.defaultConditions ?? ''} onChange={(event) => update('defaultConditions', event.target.value || null)} rows={2} />
          </Field>
        </div>
      </Panel>
    </div>
  )
}
