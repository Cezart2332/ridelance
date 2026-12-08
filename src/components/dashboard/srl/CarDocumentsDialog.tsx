import { useState } from 'react'

import type { Car } from '../../../services/cars.service'
import type { Rental, RentalDocumentType } from '../../../services/rentals.service'
import { Button, Dialog, Field, Select } from '../pfa-ui'
import { RentalDocumentsPanel } from './RentalDocumentsPanel'

/**
 * Generarea unui document, pornită de pe mașină. Contractul și procesele-verbale sunt ale unei
 * închirieri: dialogul alege închirierea (când sunt mai multe) și abia apoi arată panoul de
 * documente. Fără închirieri, o spune și oferă drumul.
 */

const formatDate = (iso: string): string => new Date(iso).toLocaleDateString('ro-RO')

/** Închirierea propusă: cea deschisă. Dintre cele încheiate, cea mai recentă. */
function preferredRental(rentals: Rental[]): Rental | null {
  const open = rentals.find((r) => r.status !== 'completed' && r.status !== 'cancelled')
  if (open) return open
  return [...rentals].sort((a, b) => b.startAtUtc.localeCompare(a.startAtUtc))[0] ?? null
}

export interface CarDocumentsDialogProps {
  open: boolean
  car: Car | null
  /** Închirierile mașinii, în ordinea în care le-a dat serverul. */
  rentals: Rental[]
  /** Ce documente se pot genera de aici. Lipsă = toate. */
  only?: RentalDocumentType[]
  title: string
  onClose: () => void
  /** Deschide o închiriere nouă — singurul drum când mașina n-a fost încă închiriată. */
  onNewRental: () => void
}

/** Se montează doar când e deschis: alegerea închirierii pornește atunci din `preferredRental`. */
export function CarDocumentsDialog(props: CarDocumentsDialogProps) {
  if (!props.open) return null
  return <CarDocumentsPicker {...props} />
}

function CarDocumentsPicker({ car, rentals, only, title, onClose, onNewRental }: CarDocumentsDialogProps) {
  const [rentalId, setRentalId] = useState<string | null>(() => preferredRental(rentals)?.id ?? null)
  const rental = rentals.find((r) => r.id === rentalId) ?? null

  return (
    <Dialog
      open
      onClose={onClose}
      width={600}
      title={title}
      subtitle={car ? `${car.brand} ${car.model}, ${car.year}` : undefined}
      footer={<Button onClick={onClose}>Închide</Button>}
    >
      {rentals.length === 0 ? (
        <div className="p-stack" style={{ gap: 14 }}>
          <p className="p-muted">Documentele se fac pe o închiriere: ele scriu cine ia mașina, pe ce perioadă și pe ce bani. Mașina asta n-a fost încă închiriată.</p>
          <div>
            <Button variant="primary" onClick={onNewRental}>
              Închiriere nouă
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-stack" style={{ gap: 14 }}>
          {/* Selectorul apare doar când chiar e ceva de ales. */}
          {rentals.length > 1 && (
            <Field label="Închirierea">
              <Select
                aria-label="Închirierea"
                value={rentalId ?? ''}
                onValueChange={setRentalId}
                options={rentals.map((entry) => ({
                  value: entry.id,
                  label: `${entry.publicCode} · ${entry.tenant.name} · ${formatDate(entry.startAtUtc)} – ${formatDate(entry.endAtUtc)}`,
                }))}
              />
            </Field>
          )}
          {rental && <RentalDocumentsPanel rental={rental} only={only} />}
        </div>
      )}
    </Dialog>
  )
}

export default CarDocumentsDialog
