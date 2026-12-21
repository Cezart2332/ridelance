import { useState } from 'react'
import { LuCar, LuFileText, LuKeyRound, LuWallet } from 'react-icons/lu'

import { srlCarPath } from '../../../config/srlNavigation'
import type { Rental, RentalStatus } from '../../../services/rentals.service'
import { Badge, Button, Money, Sheet, Tabs, type Tone } from '../pfa-ui'
import { daysBetween, dayOf, formatDay, type Due } from './data/fleet'
import { Lines } from './parts'
import { RentalChecksPanel } from './RentalChecksPanel'
import { RentalDocumentsPanel } from './RentalDocumentsPanel'
import { RentalPaymentsPanel } from './RentalPaymentsPanel'

/** `draft` și `cancelled` vin din decizii, restul din calendar. Sursa e serverul; aici doar se numesc. */
const STATUS: Record<RentalStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Pregătit', tone: 'neutral' },
  upcoming: { label: 'Viitor', tone: 'accent' },
  active: { label: 'Activ', tone: 'pos' },
  ending_soon: { label: 'Se încheie', tone: 'warn' },
  completed: { label: 'Încheiat', tone: 'neutral' },
  cancelled: { label: 'Anulat', tone: 'neutral' },
}

export function RentalBadge({ status }: { status: RentalStatus }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>
}

export type RentalSheetTab = 'details' | 'payments' | 'documents' | 'handover'

/** Contractul, într-un panou lateral: datele lui, plățile, documentele și predarea, fără să pleci din listă. */
export function RentalSheet({ rental, due, initialTab = 'details', onClose }: { rental: Rental | null; due?: Due | null; initialTab?: RentalSheetTab; onClose: () => void }) {
  if (!rental) return null
  // `key`: alt contract pornește de la primul tab, cu datele lui.
  return <RentalSheetContent key={rental.id} rental={rental} due={due ?? null} initialTab={initialTab} onClose={onClose} />
}

function RentalSheetContent({ rental, due, initialTab, onClose }: { rental: Rental; due: Due | null; initialTab: RentalSheetTab; onClose: () => void }) {
  const [tab, setTab] = useState<RentalSheetTab>(initialTab)
  const days = daysBetween(dayOf(rental.startAtUtc), dayOf(rental.endAtUtc))
  return (
    <Sheet
      open
      onClose={onClose}
      width={600}
      title={
        <span className="p-row" style={{ gap: 10 }}>
          {rental.publicCode}
          <RentalBadge status={rental.status} />
        </span>
      }
      label={`Contractul ${rental.publicCode}`}
    >
      <div className="p-sheettabs">
        <Tabs<RentalSheetTab>
          label="Contract"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'details', label: <><LuFileText aria-hidden /> Contract</> },
            { value: 'payments', label: <><LuWallet aria-hidden /> Plăți</> },
            { value: 'documents', label: <><LuFileText aria-hidden /> Documente</> },
            { value: 'handover', label: <><LuKeyRound aria-hidden /> Predare</> },
          ]}
        />
      </div>
      <div className="p-stack" style={{ padding: 20, gap: 18 }}>
        {tab === 'details' && (
          <>
            <Lines
              rows={[
                ['Client', rental.tenant.name],
                rental.tenant.phone ? ['Telefon', rental.tenant.phone] : null,
                ['Mașină', rental.carLabel],
                ['Perioadă', `${formatDay(rental.startAtUtc)} – ${formatDay(rental.endAtUtc)}`],
                ['Durată', `${days} de zile`],
                ['Chirie pe săptămână', <Money key="rent" value={rental.weeklyRentBani / 100} />],
                ['Garanție', <Money key="deposit" value={rental.depositBani / 100} />],
                due ? ['Următoarea scadență', formatDay(due.day)] : null,
                ['Valoarea contractului', <Money key="value" value={rental.contractValueBani / 100} />],
              ]}
            />
            <div className="p-row p-row--wrap">
              <Button to={srlCarPath(rental.carId)} icon={LuCar}>Deschide mașina</Button>
            </div>
          </>
        )}
        {tab === 'payments' && <RentalPaymentsPanel rental={rental} />}
        {tab === 'documents' && <RentalDocumentsPanel rental={rental} />}
        {tab === 'handover' && <RentalChecksPanel rental={rental} />}
      </div>
    </Sheet>
  )
}
