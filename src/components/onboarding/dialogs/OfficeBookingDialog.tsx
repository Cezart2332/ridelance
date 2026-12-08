import { OFFICE_ADDRESS, OfficeBookingCalendar } from '../../office/OfficeBookingCalendar'
import { Dialog } from '../../dashboard/pfa-ui'

interface OfficeBookingDialogProps {
  open: boolean
  onClose: () => void
  defaultName?: string
  defaultEmail?: string
  defaultPhone?: string
}

/**
 * Programarea la birou, pentru cine preferă să rezolve față în față.
 *
 * Calendarul e cel din `src/components/office/OfficeBookingCalendar.tsx` — același de pe pagina de
 * contact și din dashboard, peste aceleași endpointuri (`office/slots`, `office/appointments`).
 * Aici primește doar un cadru: onboardingul nu are unde să-l așeze inline fără să scoată userul
 * din pasul curent.
 */
export function OfficeBookingDialog({ open, onClose, defaultName, defaultEmail, defaultPhone }: OfficeBookingDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Programează o vizită la birou" subtitle={OFFICE_ADDRESS} width={600}>
      <OfficeBookingCalendar embedded compact defaultName={defaultName} defaultEmail={defaultEmail} defaultPhone={defaultPhone} />
    </Dialog>
  )
}
