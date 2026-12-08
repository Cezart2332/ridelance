import { useEffect, useState } from 'react'
import type { Car } from '../../../services/cars.service'
import {
  RENTAL_ACCESSORIES,
  rentalsService,
  type RentalDefaults,
  type Tenant,
  type TenantType,
} from '../../../services/rentals.service'
import { Button, Check, Dialog, Field, Input, Note, Select, Textarea } from '../pfa-ui'
import { DateField } from '../../common/DateField'

/**
 * Închirierea nouă, ca dialog.
 *
 * Stătea în pagina de închirieri, care e acum doar istoric: o închiriere se deschide de pe mașina
 * care se dă, nu dintr-o listă de contracte. De aceea primește `fixedCarId` — când se pornește din
 * pagina unei mașini, selectorul de mașină nici nu se mai arată.
 *
 * Chiriașii și valorile firmei se încarcă singure, la deschidere: fiecare loc din care se poate
 * porni o închiriere ar fi trebuit altfel să le ceară separat, iar unul dintre ele ar fi uitat.
 */

const TENANT_TYPES: { value: TenantType; label: string }[] = [
  { value: 'Individual', label: 'Persoană fizică' },
  { value: 'Pfa', label: 'PFA' },
  { value: 'Srl', label: 'SRL' },
]

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Perioada implicită propusă la o închiriere nouă — două luni, minimul obișnuit din flote. */
const DEFAULT_PERIOD_DAYS = 60

export interface NewRentalDialogProps {
  open: boolean
  cars: Car[]
  /** Mașina, când dialogul se deschide de pe ea. Fără ea, se alege din listă. */
  fixedCarId?: string
  onClose: () => void
  onSaved: () => void
}

export function NewRentalDialog({ open, cars, fixedCarId, onClose, onSaved }: NewRentalDialogProps) {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [defaults, setDefaults] = useState<RentalDefaults | null>(null)
  const [pickedCarId, setPickedCarId] = useState<string | null>(null)
  /** `''` înseamnă „chiriaș nou". Un chiriaș existent nu se mai retastează. */
  const [tenantId, setTenantId] = useState('')
  const [tenantName, setTenantName] = useState('')
  const [tenantType, setTenantType] = useState<TenantType>('Individual')
  const [fiscalCode, setFiscalCode] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [otherCosts, setOtherCosts] = useState('')
  const [hasKmLimit, setHasKmLimit] = useState(false)
  const [mileageLimit, setMileageLimit] = useState('')
  const [extraKmCost, setExtraKmCost] = useState('')
  const [fuelRule, setFuelRule] = useState('')
  const [fuelLevel, setFuelLevel] = useState('')
  const [accessories, setAccessories] = useState<string[]>([])
  const [accessoriesOther, setAccessoriesOther] = useState('')
  // Inițializatoare leneșe: citirea ceasului e impură, deci nu are ce căuta în corpul randării.
  const [start, setStart] = useState(() => isoDate(new Date()))
  const [end, setEnd] = useState(() => isoDate(new Date(Date.now() + DEFAULT_PERIOD_DAYS * 86_400_000)))
  const [rent, setRent] = useState('')
  const [deposit, setDeposit] = useState('')
  const [mileage, setMileage] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false

    Promise.all([rentalsService.getTenants(), rentalsService.getDefaults()])
      .then(([myTenants, myDefaults]) => {
        if (cancelled) return
        setTenants(myTenants)
        setDefaults(myDefaults)
      })
      // Lipsa lor nu blochează: formularul rămâne gol, iar omul îl completează de mână.
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [open])

  const carId = fixedCarId ?? pickedCarId ?? cars[0]?.id ?? ''
  const selectedCar = cars.find((c) => c.id === carId)

  /**
   * Ordinea de precompletare: ce a tastat omul, apoi valorile firmei, apoi prețul anunțului.
   * Firma bate anunțul pentru că e o decizie luată o dată pentru toate mașinile; anunțul e ultimul
   * refugiu, pentru flotele care n-au apucat să-și seteze nimic.
   *
   * Nimic din ce se vede aici nu se întoarce în setările firmei — precompletează, nu leagă.
   */
  const rentValue =
    rent || (defaults?.weeklyRentBani != null ? String(defaults.weeklyRentBani / 100) : '')
    || (selectedCar ? String(selectedCar.pricePerWeek) : '')
  const depositValue = deposit || (defaults?.depositBani != null ? String(defaults.depositBani / 100) : '')
  const extraKmValue =
    extraKmCost || (defaults?.extraKmCostBani != null ? String(defaults.extraKmCostBani / 100) : '')
  const mileageLimitValue = mileageLimit || (defaults?.mileageLimit != null ? String(defaults.mileageLimit) : '')
  const fuelRuleValue = fuelRule || defaults?.fuelRule || ''
  const kmLimitChecked = hasKmLimit || (defaults?.hasKmLimit ?? false)

  const save = async () => {
    if (!carId) {
      setError('Alege mașina.')
      return
    }

    if (!tenantId && !tenantName.trim()) {
      setError('Alege un chiriaș sau scrie numele unuia nou.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await rentalsService.create({
        carId,
        tenantId: tenantId || null,
        // Datele chiriașului pleacă doar când e unul nou. Pentru unul existent, serverul le are —
        // retrimiterea lor ar fi însemnat că formularul poate rescrie tăcut un chiriaș.
        tenant: tenantId
          ? null
          : {
              name: tenantName.trim(),
              type: tenantType,
              cnp: tenantType === 'Individual' ? fiscalCode.trim() || null : null,
              cui: tenantType === 'Individual' ? null : fiscalCode.trim() || null,
              idSeries: null,
              idNumber: null,
              regCom: null,
              address: null,
              phone: phone.trim() || null,
              email: email.trim() || null,
              driverLicenseNumber: null,
            },
        startAtUtc: new Date(`${start}T12:00:00Z`).toISOString(),
        endAtUtc: new Date(`${end}T12:00:00Z`).toISOString(),
        weeklyRentBani: rentValue ? Math.round(Number(rentValue) * 100) : 0,
        depositBani: depositValue ? Math.round(Number(depositValue) * 100) : 0,
        otherCostsBani: otherCosts ? Math.round(Number(otherCosts) * 100) : 0,
        hasKmLimit: kmLimitChecked,
        mileageLimit: kmLimitChecked && mileageLimitValue ? Number(mileageLimitValue) : null,
        extraKmCostBani: extraKmValue ? Math.round(Number(extraKmValue) * 100) : 0,
        fuelRule: fuelRuleValue.trim() || null,
        fuelLevelAtPickup: fuelLevel.trim() || null,
        startMileage: mileage ? Number(mileage) : null,
        accessories,
        accessoriesOther: accessoriesOther.trim() || null,
        notes: notes.trim() || null,
      })
      setTenantId('')
      setTenantName('')
      setFiscalCode('')
      setPhone('')
      setEmail('')
      setRent('')
      setDeposit('')
      setOtherCosts('')
      setMileage('')
      setAccessories([])
      setAccessoriesOther('')
      setNotes('')
      onSaved()
    } catch (err) {
      // Suprapunerea de perioade e cea mai probabilă respingere; mesajul serverului o explică.
      const message = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(message ?? 'Nu am putut salva închirierea.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Închiriere nouă"
      subtitle={selectedCar && fixedCarId ? `${selectedCar.brand} ${selectedCar.model}, ${selectedCar.year}` : undefined}
      width={600}
      onSubmit={() => void save()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Renunță
          </Button>
          <Button variant="primary" type="submit" disabled={saving} loading={saving}>
            {saving ? 'Se salvează…' : 'Salvează'}
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 16 }}>
        {error && <Note tone="neg">{error}</Note>}

        {/* Mașina fixată nu se mai alege: dialogul s-a deschis de pe ea. */}
        {!fixedCarId && (
          <Field label="Mașină">
            <Select
              value={carId}
              onValueChange={setPickedCarId}
              aria-label="Mașină"
              options={cars.map((car) => ({ value: car.id, label: `${car.brand} ${car.model}, ${car.year}` }))}
            />
          </Field>
        )}

        {tenants.length > 0 && (
          <Field label="Chiriaș">
            <Select
              value={tenantId}
              onValueChange={setTenantId}
              aria-label="Chiriaș"
              options={[
                { value: '', label: 'Chiriaș nou' },
                ...tenants.map((t) => ({ value: t.id, label: `${t.name}${t.phone ? ` · ${t.phone}` : ''}` })),
              ]}
            />
          </Field>
        )}

        {/* Datele se cer o singură dată. Pentru un chiriaș ales, blocul dispare. */}
        {!tenantId && (
          <div className="p-fields">
            <Field label="Tip chiriaș">
              <Select
                value={tenantType}
                onValueChange={(value) => setTenantType(value as TenantType)}
                aria-label="Tip chiriaș"
                options={TENANT_TYPES}
              />
            </Field>
            <Field label="Nume complet">
              <Input value={tenantName} onChange={(e) => setTenantName(e.target.value)} />
            </Field>
            <Field label={tenantType === 'Individual' ? 'CNP' : 'CUI'}>
              <Input value={fiscalCode} onChange={(e) => setFiscalCode(e.target.value)} />
            </Field>
            <Field label="Telefon">
              <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <div className="p-span2">
              <Field label="Email">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
          </div>
        )}

        {/* Termenii închirierii. Grilă separată de datele chiriașului: pe aceea o ascundem când
            s-a ales un chiriaș existent, iar perioada și prețul trebuie completate oricum. */}
        <div className="p-fields">
          <DateField label="Preluare" value={start} onChange={setStart} />
          <DateField label="Predare estimată" value={end} onChange={setEnd} />
          <Field label="Chirie / săptămână (lei)">
            <Input type="number" value={rentValue} onChange={(e) => setRent(e.target.value)} />
          </Field>
          <Field label="Garanție (lei)">
            <Input type="number" value={depositValue} onChange={(e) => setDeposit(e.target.value)} />
          </Field>
          <Field label="Alte costuri (lei)">
            <Input type="number" value={otherCosts} onChange={(e) => setOtherCosts(e.target.value)} />
          </Field>
          <Field label="Nivel combustibil la preluare">
            <Input value={fuelLevel} onChange={(e) => setFuelLevel(e.target.value)} placeholder="plin, 3/4, 80%" />
          </Field>
          <div className="p-span2">
            <Field label="Regulă de retur">
              <Input value={fuelRuleValue} onChange={(e) => setFuelRule(e.target.value)} placeholder="plin → plin" />
            </Field>
          </div>
          <div className="p-span2">
            <Field label="Kilometraj la preluare">
              <Input type="number" value={mileage} onChange={(e) => setMileage(e.target.value)} />
            </Field>
          </div>
        </div>

        {/* Limita de km și numărul ei stau împreună: „cu limită" fără cifră nu înseamnă nimic. */}
        <div>
          <Check
            checked={kmLimitChecked}
            onChange={(checked) => {
              setHasKmLimit(checked)
              if (!checked) setMileageLimit('')
            }}
          >
            Limită de kilometri
          </Check>
          {kmLimitChecked && (
            <div className="p-fields" style={{ marginTop: 10 }}>
              <Field label="Km incluși">
                <Input type="number" value={mileageLimitValue} onChange={(e) => setMileageLimit(e.target.value)} />
              </Field>
              <Field label="Cost / km suplimentar (lei)">
                <Input type="number" value={extraKmValue} onChange={(e) => setExtraKmCost(e.target.value)} />
              </Field>
            </div>
          )}
        </div>

        <div>
          <div className="p-section-label">Accesorii predate</div>
          <div className="p-row p-row--wrap" style={{ gap: '6px 16px', marginBottom: 10 }}>
            {RENTAL_ACCESSORIES.map((item) => (
              <Check
                key={item}
                checked={accessories.includes(item)}
                onChange={(checked) =>
                  setAccessories(
                    checked
                      // Ordinea din catalog, nu ordinea bifării: două procese-verbale cu
                      // aceleași accesorii trebuie să le enumere la fel.
                      ? RENTAL_ACCESSORIES.filter((a) => a === item || accessories.includes(a))
                      : accessories.filter((a) => a !== item),
                  )
                }
              >
                {item}
              </Check>
            ))}
          </div>
          <Field label="Altele">
            <Input value={accessoriesOther} onChange={(e) => setAccessoriesOther(e.target.value)} />
          </Field>
        </div>

        <Field label="Observații">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </div>
    </Dialog>
  )
}

export default NewRentalDialog
