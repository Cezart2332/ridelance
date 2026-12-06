import type { SubscriptionPaymentRetry } from '../../services/stripe.service'
import { Button, Note } from './pfa-ui'

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Reînnoirea abonamentului n-a trecut: motivul, termenele și plata manuală, deasupra oricărei pagini. */
export function PaymentRetryBanner({ retry }: { retry: SubscriptionPaymentRetry }) {
  return (
    // `alert`: cititoarele de ecran anunță plata refuzată imediat, oriunde ar fi clientul în panou.
    <div role="alert" style={{ maxWidth: 1280, margin: '0 auto', padding: '20px 28px 0' }}>
      <Note
        tone="warn"
        title={`Plata abonamentului nu a trecut${retry.failureReason ? `: ${retry.failureReason}` : ''}`}
        actions={retry.payPage ? <Button variant="primary" size="sm" href={retry.payPage}>Plătește acum</Button> : undefined}
      >
        Reîncercăm pe {dateTime(retry.nextAttemptAtUtc)}. Accesul se suspendă pe {dateTime(retry.suspendsAtUtc)}.
      </Note>
    </div>
  )
}
