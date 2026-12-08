import { useState } from 'react'

import type { Car } from '../../../services/cars.service'
import { maintenanceService } from '../../../services/maintenance.service'
import { Button, Dialog, Field, Input, Note, Select, Textarea } from '../pfa-ui'
import { DateField } from '../../common/DateField'

/**
 * O intervenție de service, ca dialog.
 *
 * Stătea în pagina de mentenanță, care e acum doar istoric. Ca la închirieri, intervenția se
 * înregistrează de pe mașina care a fost în service — `fixedCarId` ascunde atunci selectorul.
 */

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export interface MaintenanceEntryDialogProps {
  open: boolean
  cars: Car[]
  /** Mașina, când dialogul se deschide de pe ea. */
  fixedCarId?: string
  onClose: () => void
  onSaved: () => void
}

export function MaintenanceEntryDialog({ open, cars, fixedCarId, onClose, onSaved }: MaintenanceEntryDialogProps) {
  // `null` = utilizatorul n-a ales încă, deci se folosește prima mașină. Un `useEffect` care ar
  // fi scris alegerea în stare ar fi fost o sincronizare inutilă a unei valori derivabile.
  const [pickedCarId, setPickedCarId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState(todayIso())
  const [mileage, setMileage] = useState('')
  const [cost, setCost] = useState('')
  const [reminderDate, setReminderDate] = useState('')
  const [reminderMileage, setReminderMileage] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Prima mașină e preselectată: majoritatea flotelor mici au una singură.
  const carId = fixedCarId ?? pickedCarId ?? cars[0]?.id ?? ''
  const selectedCar = cars.find((c) => c.id === carId)

  const save = async () => {
    if (!carId || !title.trim()) {
      setError('Alege mașina și scrie ce s-a făcut.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await maintenanceService.add({
        carId,
        title: title.trim(),
        notes: notes.trim() || null,
        // Data locală se trimite ca UTC la miezul zilei, ca fusul să n-o mute cu o zi înapoi.
        performedAtUtc: new Date(`${date}T12:00:00Z`).toISOString(),
        mileage: mileage ? Number(mileage) : null,
        costBani: cost ? Math.round(Number(cost) * 100) : 0,
        reminderDateUtc: reminderDate ? new Date(`${reminderDate}T12:00:00Z`).toISOString() : null,
        reminderMileage: reminderMileage ? Number(reminderMileage) : null,
      })
      setTitle('')
      setNotes('')
      setMileage('')
      setCost('')
      setReminderDate('')
      setReminderMileage('')
      onSaved()
    } catch {
      setError('Nu am putut salva intervenția.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width={600}
      title="Adaugă intervenție"
      subtitle={selectedCar && fixedCarId ? `${selectedCar.brand} ${selectedCar.model}, ${selectedCar.year}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Renunță
          </Button>
          <Button variant="primary" loading={saving} disabled={saving} onClick={() => void save()}>
            Salvează
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 16 }}>
        {error && <Note tone="neg">{error}</Note>}

        {!fixedCarId && (
          <Field label="Mașină">
            <Select
              value={carId}
              onValueChange={setPickedCarId}
              options={cars.map((car) => ({ value: car.id, label: `${car.brand} ${car.model}, ${car.year}` }))}
              aria-label="Mașină"
            />
          </Field>
        )}

        <Field label="Ce s-a făcut">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Schimb filtre habitaclu" />
        </Field>

        <div className="p-fields">
          <DateField label="Data" value={date} onChange={setDate} />
          <Field label="Kilometraj">
            <Input type="number" value={mileage} onChange={(e) => setMileage(e.target.value)} />
          </Field>
          <Field label="Cost (lei)">
            <Input type="number" value={cost} onChange={(e) => setCost(e.target.value)} />
          </Field>
          <Field label="Reminder la km">
            <Input type="number" value={reminderMileage} onChange={(e) => setReminderMileage(e.target.value)} />
          </Field>
          <DateField label="Reminder la dată" value={reminderDate} onChange={setReminderDate} style={{ gridColumn: '1 / -1' }} />
        </div>

        <Field label="Observații">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </Field>
      </div>
    </Dialog>
  )
}

export default MaintenanceEntryDialog
