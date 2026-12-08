import { LuCar, LuCircleCheck, LuX } from 'react-icons/lu'
import { useState } from 'react'

import { Button, Field, IconButton, Input, Modal, Note, Select, Textarea } from '../dashboard/pfa-ui'
import { carsService, getCarImageUrl, type Car, type CarLeadIntent } from '../../services/cars.service'
import { isValidRoPhone, normalizePhone } from '../../utils/phone'
import { DateField } from '../common/DateField'

/**
 * Formularul de cerere, deschis din pagina de detaliu.
 *
 * Nu se cere și nu se afișează nimic legat de plată — cererea deschide o discuție, nu o tranzacție.
 * Acordul de prelucrare a datelor e obligatoriu și nebifat implicit: fără el, backendul refuză
 * cererea, deci n-are rost trimisă.
 *
 * Pe mobil e bottom sheet, pe desktop fereastră centrată (spec §11). E același conținut: doar
 * ambalajul se schimbă, fiindcă un formular de opt câmpuri centrat pe un ecran de 390px ajunge
 * lipit de marginile lui.
 */

interface RentFormModalProps {
  open: boolean
  onClose: () => void
  car: Car | null
  /** `Waitlist` când mașina nu e disponibilă — aceleași câmpuri, alt titlu și alt buton. */
  intent?: CarLeadIntent
}

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  city: '',
  interest: 'Închiriere săptămânală',
  startDate: '',
  hasPlatformAccount: '',
  message: '',
}

export default function RentFormModal({ open, onClose, car, intent = 'Request' }: RentFormModalProps) {
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [formData, setFormData] = useState(EMPTY_FORM)

  const waitlist = intent === 'Waitlist'
  const phoneInvalid = phoneTouched && formData.phone.length > 0 && !isValidRoPhone(formData.phone)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!car) return

    if (!isValidRoPhone(formData.phone)) {
      setPhoneTouched(true)
      setError('Numărul de telefon nu pare valid. Exemplu: 0722 123 456.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      await carsService.submitLead(car.id, {
        userName: formData.name,
        userEmail: formData.email,
        userPhone: normalizePhone(formData.phone),
        city: formData.city,
        interestType: formData.interest,
        consentAccepted: consent,
        intent,
        preferredStartDate: formData.startDate || null,
        // Perioada nu se mai întreabă în formular; se stabilește în discuția cu proprietarul.
        weeks: null,
        hasPlatformAccount:
          formData.hasPlatformAccount === '' ? null : formData.hasPlatformAccount === 'yes',
        message: formData.message || null,
      })
      setSubmitted(true)
    } catch {
      // Datele rămân în formular: cine a completat opt câmpuri nu le retastează pentru o eroare
      // de rețea.
      setError('Nu am putut trimite cererea. Verifică datele și încearcă din nou.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    onClose()
    setTimeout(() => {
      setSubmitted(false)
      setError(null)
      setConsent(false)
      setPhoneTouched(false)
      setFormData(EMPTY_FORM)
    }, 300)
  }

  const cover = car?.images?.[0]

  return (
    <Modal open={open} onClose={handleClose} label={car ? `${car.brand} ${car.model} ${car.year}` : 'Cerere'} width={520} className="p-rent">
      <div className="p-rent__handle" aria-hidden>
        <span />
      </div>

      {/* Antet: ce mașină și la ce preț — altfel nu se vede pentru ce se trimite cererea. */}
      <div className="p-rent__head">
        <span className="p-rent__thumb">{cover ? <img src={getCarImageUrl(cover.imageUrl)} alt="" /> : <LuCar aria-hidden />}</span>

        <div style={{ minWidth: 0, flex: 1 }}>
          <strong className="p-ellipsis">{car ? `${car.brand} ${car.model} ${car.year}` : 'Alege un vehicul din listă'}</strong>
          {car && <small>{car.pricePerWeek.toLocaleString('ro-RO')} lei / săptămână</small>}
        </div>

        <IconButton icon={LuX} label="Închide" onClick={handleClose} />
      </div>

      <div className="p-rent__body">
        {!submitted ? (
          <form onSubmit={handleSubmit} className="p-rent__form">
            <p className="p-rent__lead">{waitlist ? 'Te anunțăm când se eliberează' : 'Spune-ne cum te găsim'}</p>

            <Field label="Nume complet *" htmlFor="rent-name">
              <Input id="rent-name" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
            </Field>

            <div className="p-rent__pair">
              <Field label="Telefon *" htmlFor="rent-phone" error={phoneInvalid ? 'Exemplu: 0722 123 456' : undefined}>
                <Input
                  id="rent-phone"
                  required
                  type="tel"
                  aria-invalid={phoneInvalid || undefined}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  onBlur={() => setPhoneTouched(true)}
                />
              </Field>
              <Field label="Email *" htmlFor="rent-email">
                <Input id="rent-email" type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
              </Field>
            </div>

            <div className="p-rent__pair">
              <Field label="Oraș *" htmlFor="rent-city">
                <Input id="rent-city" required value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} />
              </Field>
              <DateField fullWidth label="De când ai nevoie de mașină" value={formData.startDate} onChange={(startDate) => setFormData({ ...formData, startDate })} />
            </div>

            <Field label="Tip interes">
              <Select
                aria-label="Tip interes"
                value={formData.interest}
                onValueChange={(interest) => setFormData({ ...formData, interest })}
                options={[
                  { value: 'Închiriere săptămânală', label: 'Închiriere săptămânală' },
                  { value: 'La rămânere', label: 'La rămânere' },
                ]}
              />
            </Field>

            <Field label="Ai deja cont pe Uber sau Bolt?">
              <Select
                aria-label="Ai deja cont pe Uber sau Bolt?"
                value={formData.hasPlatformAccount}
                placeholder="Alege"
                onValueChange={(hasPlatformAccount) => setFormData({ ...formData, hasPlatformAccount })}
                options={[
                  { value: 'yes', label: 'Da, lucrez deja pe platforme' },
                  { value: 'no', label: 'Nu, sunt la început' },
                ]}
              />
            </Field>

            <Field label="Mesaj (opțional)" htmlFor="rent-message">
              <Textarea id="rent-message" rows={2} value={formData.message} onChange={(e) => setFormData({ ...formData, message: e.target.value })} />
            </Field>

            <label className="p-terms">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
              <span>
                Sunt de acord cu prelucrarea datelor pentru a fi contactat, conform{' '}
                <a href="/privacy-policy" target="_blank" rel="noopener">
                  politicii de confidențialitate
                </a>
                .
              </span>
            </label>

            {error && <Note tone="neg">{error}</Note>}

            <Button type="submit" variant="primary" size="lg" block disabled={!consent} loading={submitting}>
              {waitlist ? 'Anunță-mă când e liberă' : 'Trimite cererea'}
            </Button>

            <p className="p-rent__fine">Fără plată online. Te contactăm pentru confirmare și programare.</p>
          </form>
        ) : (
          // Confirmarea nu se închide singură: e singurul loc unde scrie ce urmează.
          <div className="p-rent__done">
            <span className="p-rent__done-icon">
              <LuCircleCheck aria-hidden />
            </span>
            <div>
              <h2>Cererea a fost trimisă</h2>
              <p>Te contactăm în maximum 24 de ore lucrătoare pentru detalii și programare.</p>
            </div>
            <Button size="lg" onClick={handleClose}>
              Închide
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
