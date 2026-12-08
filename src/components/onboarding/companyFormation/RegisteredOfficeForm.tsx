import { LuPlus, LuTrash2 } from 'react-icons/lu'
import { useId, useMemo, useState } from 'react'

import {
  emptyAdresa,
  emptyPersoana,
  type Adresa,
  type CompanyFormationOffice,
  type CompanyFormationOwner,
  type ConsultoOffice,
  type PersoanaFizica,
  type RegisteredOfficeType,
} from '../../../services/companyFormation.service'
import { PanelCard } from '../PanelCard'
import { Button, Check, Field, IconButton, Input, Note } from '../../dashboard/pfa-ui'
import { AdresaForm } from './AdresaForm'
import { OfficeZonePicker } from './OfficeZonePicker'
import { PersoanaFizicaForm } from './PersoanaFizicaForm'
import { hasAddress, missingOfficeFields, sameAddress } from './officeRules'

/**
 * Id-ul unui proprietar nou se generează în pagină, nu pe server: două autosave-uri pornite
 * înainte ca primul să răspundă ar crea altfel de două ori aceeași persoană.
 */
function newOwnerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Contextele nesecurizate n-au randomUUID. Serverul cere un GUID valid, deci păstrăm
  // versiunea și varianta; restul e aleatoriu.
  const hex = (n: number) =>
    Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('')

  const variant = (8 + Math.floor(Math.random() * 4)).toString(16)
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`
}

export interface RegisteredOfficeValue {
  office: CompanyFormationOffice
  owners: CompanyFormationOwner[]
}

interface RegisteredOfficeFormProps {
  value: RegisteredOfficeValue
  /** Domiciliul solicitantului: bifa „sediul e la adresa din buletin" îl copiază. */
  domiciliu: Adresa
  offices: ConsultoOffice[] | null | undefined
  /**
   * `commit` = alegerea trebuie salvată acum (radio, bifă), nu la următoarea ieșire din câmp.
   * Unde nu există salvare de draft (comanda de pe site), se poate ignora.
   */
  onChange: (next: RegisteredOfficeValue, commit: boolean) => void
  onBlur: () => void
  disabled?: boolean
  /**
   * Onboardingul cere emailul fiecărui proprietar: după semnarea dosarului îi trimitem acolo
   * acordul de semnat. Comenzile de pe site n-au semnare la distanță.
   */
  askOwnerEmail?: boolean
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Un grup de radio-uri native, cu etichete. */
function RadioSet({
  name,
  value,
  options,
  onChange,
  disabled,
  row = false,
  label,
}: {
  name: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  disabled: boolean
  row?: boolean
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`o-radios${row ? ' o-radios--row' : ''}`}>
      {options.map((option) => (
        <label key={option.value} className="o-radio">
          <input type="radio" name={name} value={option.value} checked={value === option.value} disabled={disabled} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  )
}

/**
 * Sediul social al firmei de înființat: o zonă din lista Consulto sau o adresă proprie, cu
 * proprietarii ei. Același formular în onboarding („Nu am PFA") și la serviciile cumpărate de pe
 * site — de aceea nu știe nimic despre salvare.
 */
/** Emailul proprietarului: acolo pleacă acordul de semnat. */
function OwnerEmailField({
  value,
  onChange,
  onBlur,
  disabled,
}: {
  value: string
  onChange: (email: string) => void
  onBlur: () => void
  disabled: boolean
}) {
  const [touched, setTouched] = useState(false)
  const invalid = touched && !EMAIL_PATTERN.test(value.trim())
  const id = useId()
  return (
    <Field label="Emailul proprietarului" htmlFor={id} error={invalid ? 'Adresa de email nu e validă.' : undefined}>
      <Input
        id={id}
        type="email"
        inputMode="email"
        autoComplete="off"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          setTouched(true)
          onBlur()
        }}
        disabled={disabled}
        aria-invalid={invalid || undefined}
      />
    </Field>
  )
}

export function RegisteredOfficeForm({
  value,
  domiciliu,
  offices,
  onChange,
  onBlur,
  disabled = false,
  askOwnerEmail = false,
}: RegisteredOfficeFormProps) {
  const { office, owners } = value

  // Bifa nu are corespondent în model: la reîncărcare o deducem din faptul că cele două
  // adrese sunt identice.
  const [mirrorsHome, setMirrorsHome] = useState<boolean | null>(null)

  const mirrors = useMemo(() => {
    if (mirrorsHome !== null) return mirrorsHome
    return hasAddress(office.adresa) && sameAddress(office.adresa, domiciliu)
  }, [mirrorsHome, office, domiciliu])

  const patchOffice = (next: Partial<CompanyFormationOffice>) =>
    onChange({ office: { ...office, ...next }, owners }, false)

  const commitOffice = (next: Partial<CompanyFormationOffice>) =>
    onChange({ office: { ...office, ...next }, owners }, true)

  const setType = (type: RegisteredOfficeType) => commitOffice({ type })

  const setMirror = (checked: boolean) => {
    setMirrorsHome(checked)
    commitOffice({ adresa: checked ? { ...domiciliu } : emptyAdresa() })
  }

  const blankOwner = (position: number): CompanyFormationOwner => ({
    id: newOwnerId(),
    position,
    persoana: emptyPersoana(),
  })

  const addOwner = () => onChange({ office, owners: [...owners, blankOwner(owners.length)] }, false)

  const removeOwner = (index: number) =>
    onChange({ office, owners: owners.filter((_, i) => i !== index) }, true)

  const setOwnerPersoana = (index: number, persoana: PersoanaFizica) =>
    onChange({ office, owners: owners.map((o, i) => (i === index ? { ...o, persoana } : o)) }, false)

  const setOwnerEmail = (index: number, email: string) =>
    onChange({ office, owners: owners.map((o, i) => (i === index ? { ...o, email } : o)) }, false)

  const isOwn = office.type === 'Own'
  const needsOwners = isOwn && office.isOwner === false
  const officeMissing = isOwn ? missingOfficeFields(office.adresa) : []

  const uid = useId()

  return (
    <>
      <PanelCard>
        <RadioSet
          name={`${uid}-type`}
          label="Tipul sediului"
          value={office.type ?? ''}
          onChange={(next) => setType(next as RegisteredOfficeType)}
          disabled={disabled}
          options={[
            { value: 'ConsultoProvided', label: 'Folosesc o adresă pusă la dispoziție de Consulto' },
            { value: 'Own', label: 'Am adresă proprie' },
          ]}
        />
      </PanelCard>

      {office.type === 'ConsultoProvided' &&
        (offices && offices.length > 0 ? (
          <PanelCard title="În ce zonă vrei sediul social?">
            <OfficeZonePicker
              offices={offices}
              value={office.consultoOfficeId ?? null}
              onChange={(consultoOfficeId) => commitOffice({ consultoOfficeId })}
              disabled={disabled}
            />
          </PanelCard>
        ) : (
          <Note>Momentan nu există zone disponibile. Alege „Am adresă proprie" sau revino mai târziu.</Note>
        ))}

      {isOwn && (
        <>
          <PanelCard title="Ești proprietarul imobilului?">
            <RadioSet
              row
              name={`${uid}-owner`}
              label="Ești proprietarul imobilului?"
              value={office.isOwner === null ? '' : String(office.isOwner)}
              disabled={disabled}
              options={[
                { value: 'true', label: 'Da' },
                { value: 'false', label: 'Nu' },
              ]}
              onChange={(next) => {
                const isOwner = next === 'true'
                onChange(
                  {
                    office: { ...office, isOwner },
                    // „Nu" înseamnă cel puțin un proprietar de declarat — deschidem direct
                    // formularul, ca pasul următor să fie evident.
                    owners: !isOwner && owners.length === 0 ? [blankOwner(0)] : owners,
                  },
                  true,
                )
              }}
            />
          </PanelCard>

          <PanelCard title="Sediul social">
            <div className="o-stack" style={{ gap: 16 }}>
              {/*
                Bifat implicit când OCR-ul a citit adresa din buletin: în marea majoritate a
                cazurilor sediul E acolo, iar cine face excepție o debifează. Câmpurile rămân
                read-only cât timp e bifat — altfel s-ar putea edita o copie care se rescrie
                la următoarea salvare.
              */}
              <Check checked={mirrors} onChange={setMirror} disabled={disabled || !hasAddress(domiciliu)}>
                Sediul social este la adresa din buletin
              </Check>

              {mirrors && !disabled && (
                <div>
                  <Button variant="link" size="sm" onClick={() => setMirror(false)}>
                    Modifică
                  </Button>
                </div>
              )}

              <AdresaForm value={office.adresa} onChange={(adresa) => patchOffice({ adresa })} onBlur={onBlur} disabled={disabled || mirrors} />

              {officeMissing.length > 0 && (
                <div role="status" aria-live="polite">
                  <Note>Mai lipsește: {officeMissing.join(', ')}.</Note>
                </div>
              )}
            </div>
          </PanelCard>

          {needsOwners && (
            <>
              {owners.map((owner, index) => (
                <PanelCard
                  key={owner.id || `nou-${index}`}
                  title={`Proprietar ${index + 1}`}
                  action={
                    owners.length > 1 ? (
                      <IconButton icon={LuTrash2} label={`Elimină proprietarul ${index + 1}`} onClick={() => removeOwner(index)} disabled={disabled} />
                    ) : undefined
                  }
                >
                  <div className="o-stack" style={{ gap: 16 }}>
                    <PersoanaFizicaForm value={owner.persoana} onChange={(persoana) => setOwnerPersoana(index, persoana)} onBlur={onBlur} disabled={disabled} />
                    {askOwnerEmail && (
                      <OwnerEmailField value={owner.email ?? ''} onChange={(email) => setOwnerEmail(index, email)} onBlur={onBlur} disabled={disabled} />
                    )}
                  </div>
                </PanelCard>
              ))}

              <div>
                <Button variant="ghost" icon={LuPlus} onClick={addOwner} disabled={disabled}>
                  Adaugă proprietar
                </Button>
              </div>
            </>
          )}

          <PanelCard>
            <div className="o-checks">
              <Check checked={office.acknowledgedOwnershipDocs} onChange={(checked) => commitOffice({ acknowledgedOwnershipDocs: checked })} disabled={disabled}>
                Dețin actele de proprietate pentru imobilul declarat ca sediu.
              </Check>
              <Check checked={office.acknowledgedSubmitLater} onChange={(checked) => commitOffice({ acknowledgedSubmitLater: checked })} disabled={disabled}>
                Înțeleg că actele sunt transmise către Consulto de echipa RideLance.
              </Check>
              {needsOwners && (
                <Check checked={office.acknowledgedOwnerConsent === true} onChange={(checked) => commitOffice({ acknowledgedOwnerConsent: checked })} disabled={disabled}>
                  Înțeleg că este necesar acordul scris al proprietarului.
                </Check>
              )}
            </div>
          </PanelCard>
        </>
      )}
    </>
  )
}
