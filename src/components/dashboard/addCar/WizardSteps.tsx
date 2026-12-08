import { LuStar, LuTrash2, LuUpload } from 'react-icons/lu'

import { AddressSearch } from '../../cars/map/AddressSearch'
import { PinPicker } from '../../cars/map/LazyMaps'
import { reverseGeocode } from '../../../lib/geocoding'
import { Check, ChipPicker, Combobox, Field, Input, Note, Select, Switch, Textarea } from '../pfa-ui'
import {
  AVAILABILITY,
  BADGE_OPTIONS,
  ENGINES,
  MINIMUM_PERIODS,
  OFFER_TYPES,
  SEATS,
  TRANSMISSIONS,
  dossierCompletion,
  type CarDraft,
  type WizardMode,
} from './wizardModel'
import { BOLT_CATEGORIES, CAR_BRANDS, UBER_CATEGORIES, modelsForBrand } from '../../../data/carCatalog'
import { HIDDEN_PLATE_LEI } from '../srl/paidExtras'
import { DateField } from '../../common/DateField'
import { TalonScan } from '../srl/TalonScan'

/**
 * Conținutul fiecărui pas. Separat de învelișul wizardului ca pașii să rămână citibili — un
 * singur fișier cu formular, navigare, upload și publicare devine imposibil de urmărit.
 */

type Update = <K extends keyof CarDraft>(key: K, value: CarDraft[K]) => void

const opts = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="p-cpsub" style={{ margin: '4px 0 0' }}>{children}</h3>
}

// ── 1. Vehicul ────────────────────────────────────────────────────────────────────────────

export function VehicleStep({ draft, update }: { draft: CarDraft; update: Update }) {
  const setBrand = (value: string) => {
    update('brand', value)
    // Modelul aparține mărcii. Rămas pe loc la schimbarea ei, ar fi produs perechi care
    // nu există — „Dacia Corolla".
    if (value.trim().toLowerCase() !== draft.brand.trim().toLowerCase()) {
      update('model', '')
    }
  }
  const brandOptions = CAR_BRANDS.filter((b) => b.toLowerCase().includes(draft.brand.toLowerCase())).slice(0, 30)
  const modelOptions = modelsForBrand(draft.brand).filter((m) => m.toLowerCase().includes(draft.model.toLowerCase()))

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <div className="p-fields">
        {/* Text liber: catalogul acoperă mult, dar nu tot. O marcă lipsă nu are voie să blocheze
            publicarea unui anunț — se scrie de mână și merge mai departe. */}
        <Field label="Marcă *">
          <Combobox value={draft.brand} onInputChange={setBrand} options={brandOptions} getLabel={(o) => o} onPick={setBrand} aria-label="Marcă" />
        </Field>
        <Field label="Model *">
          <Combobox
            value={draft.model}
            onInputChange={(value) => update('model', value)}
            options={modelOptions}
            getLabel={(o) => o}
            onPick={(value) => update('model', value)}
            placeholder={draft.brand ? undefined : 'Alege întâi marca'}
            aria-label="Model"
          />
        </Field>
        <Field label="An fabricație *">
          <Input type="number" value={draft.year} onChange={(e) => update('year', e.target.value)} />
        </Field>
        <Field label="Motorizare">
          <Select value={draft.engine} onValueChange={(v) => update('engine', v)} aria-label="Motorizare" options={opts(ENGINES)} />
        </Field>
        <Field label="Transmisie">
          <Select value={draft.transmission} onValueChange={(v) => update('transmission', v)} aria-label="Transmisie" options={opts(TRANSMISSIONS)} />
        </Field>
        <Field label="Culoare">
          <Input value={draft.color} onChange={(e) => update('color', e.target.value)} />
        </Field>
        <Field label="Număr locuri">
          <Select value={draft.seats} onValueChange={(v) => update('seats', v)} aria-label="Număr locuri" options={opts(SEATS)} />
        </Field>
      </div>

      <SectionTitle>Categorii ridesharing</SectionTitle>
      <div className="p-fields">
        <Field label="Categorii Uber">
          <ChipPicker
            label="Categorii Uber"
            options={UBER_CATEGORIES}
            value={draft.uberCategories}
            onChange={(next) => update('uberCategories', next)}
          />
        </Field>
        <Field label="Categorii Bolt">
          <ChipPicker
            label="Categorii Bolt"
            options={BOLT_CATEGORIES}
            value={draft.boltCategories}
            onChange={(next) => update('boltCategories', next)}
          />
        </Field>
      </div>
    </div>
  )
}

// ── 2. Ofertă ─────────────────────────────────────────────────────────────────────────────

export function OfferStep({
  draft,
  update,
  mode,
}: {
  draft: CarDraft
  update: Update
  mode: WizardMode
}) {
  const isAdmin = mode === 'admin'

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <div className="p-fields">
        <Field label="Preț / săptămână (lei) *">
          <Input type="number" value={draft.pricePerWeek} onChange={(e) => update('pricePerWeek', e.target.value)} />
        </Field>
        {/* Reducerea o stabilește doar RIDElance; un proprietar își scrie un singur preț. */}
        {isAdmin && (
          <Field label="Preț vechi (lei)">
            <Input type="number" value={draft.oldPrice} onChange={(e) => update('oldPrice', e.target.value)} />
          </Field>
        )}
        <Field label="Garanție (lei)">
          <Input type="number" value={draft.garantie} onChange={(e) => update('garantie', e.target.value)} />
        </Field>
        <Field label="Tip ofertă">
          <Select value={draft.offerType} onValueChange={(v) => update('offerType', v)} aria-label="Tip ofertă" options={opts(OFFER_TYPES)} />
        </Field>
        <Field label="Perioadă minimă">
          <Select value={draft.minimumPeriod} onValueChange={(v) => update('minimumPeriod', v)} aria-label="Perioadă minimă" options={opts(MINIMUM_PERIODS)} />
        </Field>
        <Field label="Disponibilitate">
          <Select value={draft.status} onValueChange={(v) => update('status', v)} aria-label="Disponibilitate" options={opts(AVAILABILITY)} />
        </Field>
        {/* Data apare doar când e cerută de opțiunea aleasă — altfel ar fi un câmp mort. */}
        {draft.status === 'Disponibilă de la o dată' && (
          <DateField label="Disponibilă din" value={draft.availableFrom} onChange={(next) => update('availableFrom', next)} />
        )}
        <div className="p-span2">
          <Field label="Condiții principale">
            <Textarea
              rows={2}
              value={draft.conditions}
              onChange={(e) => update('conditions', e.target.value)}
              placeholder="Garanție 500 lei. Perioadă minimă 2 luni. Notificare cu 7 zile înainte de predare."
            />
          </Field>
        </div>
        <div className="p-span2">
          <Field label="Descriere publică *" hint={`${draft.description.trim().length} / 200 caractere`}>
            <Textarea rows={4} value={draft.description} onChange={(e) => update('description', e.target.value)} />
          </Field>
        </div>
      </div>

      <SectionTitle>Avantaje afișate pe anunț</SectionTitle>
      <ChipPicker
        label="Avantaje afișate pe anunț"
        options={BADGE_OPTIONS}
        value={draft.badges}
        onChange={(next) => update('badges', next)}
      />
    </div>
  )
}

// ── 3. Poze ───────────────────────────────────────────────────────────────────────────────

export interface DraftPhoto {
  id: string
  file: File
  url: string
}

export function PhotosStep({
  photos,
  onAdd,
  onRemove,
  onMakeCover,
  hidePlate,
  onHidePlate,
}: {
  photos: DraftPhoto[]
  onAdd: (files: FileList | null) => void
  onRemove: (id: string) => void
  onMakeCover: (id: string) => void
  /** Opțiunea plătită „număr ascuns”. Fără `onHidePlate` (admin) nu se oferă. */
  hidePlate?: boolean
  onHidePlate?: (next: boolean) => void
}) {
  return (
    <div className="p-stack" style={{ gap: 20 }}>
      {onHidePlate && (
        <Check checked={hidePlate === true} onChange={onHidePlate}>
          Ascunde numărul de înmatriculare în poze — {HIDDEN_PLATE_LEI} lei
        </Check>
      )}

      <label className="p-dropzone">
        <LuUpload aria-hidden />
        <strong>Încarcă fotografiile mașinii</strong>
        <span>JPG, PNG sau WEBP</span>
        <input
          type="file"
          hidden
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            onAdd(e.target.files)
            e.target.value = ''
          }}
        />
      </label>

      {photos.length > 0 && (
        <div className="p-wizphotos">
          {photos.map((photo, index) => (
            <div key={photo.id} className={`p-photogrid__item${index === 0 ? ' is-cover' : ''}`}>
              <img src={photo.url} alt="" />

              {index === 0 ? (
                <span className="p-wizphotos__cover">Principală</span>
              ) : (
                <button type="button" className="p-wizphotos__make" onClick={() => onMakeCover(photo.id)}>
                  <LuStar aria-hidden />
                  Fă principală
                </button>
              )}

              <button
                type="button"
                className="p-photogrid__remove"
                aria-label="Șterge fotografia"
                onClick={() => onRemove(photo.id)}
              >
                <LuTrash2 aria-hidden />
              </button>
            </div>
          ))}
        </div>
      )}

      <Note tone={photos.length >= 6 ? 'pos' : 'accent'}>
        {photos.length >= 6 ? 'Punctaj complet la „Recomandate".' : `${photos.length} din 6 fotografii.`}
      </Note>
    </div>
  )
}

// ── 4. Locație ────────────────────────────────────────────────────────────────────────────

export function LocationStep({ draft, update }: { draft: CarDraft; update: Update }) {
  const hasPin = draft.latitude != null && draft.longitude != null

  /**
   * Pinul mutat pe hartă completează adresa înapoi.
   *
   * Fără asta, cine alege locul pe hartă rămâne cu orașul necompletat — câmp obligatoriu — și
   * n-ar avea de unde ghici că trebuie scris separat.
   */
  const fillFromPin = (latitude: number, longitude: number) => {
    update('latitude', latitude)
    update('longitude', longitude)

    void reverseGeocode(latitude, longitude).then((place) => {
      if (!place) return
      update('address', place.label)
      if (place.city) update('location', place.city)
      if (place.zone) update('zone', place.zone)
    })
  }

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <SectionTitle>Unde se preia mașina</SectionTitle>

      <AddressSearch
        value={draft.address}
        onPick={(place) => {
          update('address', place.label)
          update('latitude', place.latitude)
          update('longitude', place.longitude)
          if (place.city) update('location', place.city)
          if (place.zone) update('zone', place.zone)
        }}
      />

      <PinPicker latitude={draft.latitude} longitude={draft.longitude} onChange={fillFromPin} />

      <div className="p-fields">
        <Field label="Oraș *">
          <Input value={draft.location} onChange={(e) => update('location', e.target.value)} />
        </Field>
        <Field label="Zonă / cartier">
          <Input value={draft.zone} onChange={(e) => update('zone', e.target.value)} />
        </Field>
      </div>

      <Note
        tone={hasPin ? 'pos' : 'accent'}
        actions={
          hasPin ? (
            <button
              type="button"
              className="p-btn p-btn--ghost p-btn--sm"
              onClick={() => {
                update('latitude', null)
                update('longitude', null)
              }}
            >
              Șterge pinul
            </button>
          ) : undefined
        }
      >
        {hasPin ? 'Pinul e setat.' : 'Fără pin, anunțul pierde 10 puncte la „Recomandate".'}
      </Note>

      <SectionTitle>Ce afișăm public</SectionTitle>
      <ul className="p-prefs">
        <ToggleRow label="Locație exactă" checked={draft.showExactLocation} onChange={(v) => update('showExactLocation', v)} />
        <ToggleRow
          label="Folosește contactele firmei"
          checked={draft.useCompanyContacts}
          onChange={(v) => update('useCompanyContacts', v)}
        />
      </ul>
    </div>
  )
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <li>
      <span style={{ fontWeight: 650 }}>{label}</span>
      <Switch checked={checked} onChange={onChange} label={label} />
    </li>
  )
}

// ── 5. Dosar ──────────────────────────────────────────────────────────────────────────────

export function DossierStep({ draft, update }: { draft: CarDraft; update: Update }) {
  const completion = Math.round(dossierCompletion(draft) * 100)

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      {/* Numărul și VIN-ul se citesc din talon: sunt cele două câmpuri din tot wizardul pe care
          nimeni nu le știe pe de rost și pe care le greșește oricine le tastează. */}
      <TalonScan
        onRead={(scan) => {
          if (scan.plateNumber) update('plateNumber', scan.plateNumber.value)
          if (scan.vin) update('vin', scan.vin.value)
        }}
      />

      <div className="p-fields">
        <Field label="Număr înmatriculare">
          <Input value={draft.plateNumber} onChange={(e) => update('plateNumber', e.target.value)} placeholder="B 123 RID" />
        </Field>
        <Field label="VIN">
          <Input value={draft.vin} onChange={(e) => update('vin', e.target.value)} />
        </Field>
        <Field label="Kilometraj curent">
          <Input type="number" value={draft.mileage} onChange={(e) => update('mileage', e.target.value)} />
        </Field>
        <DateField
          label="Data primei înmatriculări"
          value={draft.firstRegistration}
          onChange={(next) => update('firstRegistration', next)}
        />
      </div>

      <div>
        <div className="p-row p-row--between" style={{ marginBottom: 7, fontSize: 13.5 }}>
          <span style={{ fontWeight: 650 }}>Dosar completat</span>
          <strong className="p-accent">{completion}%</strong>
        </div>
        <div className="p-meter">
          <span style={{ width: `${completion}%` }} />
        </div>
      </div>
    </div>
  )
}
