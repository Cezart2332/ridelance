import { useState } from 'react'

import { Card, Money, Page, PageHeader, Stat, Stats } from '../../pfa-ui'
import { dueOf, isRunning, total, type Due } from '../data/fleet'
import { useFleet } from '../data/useFleet'
import { DueList } from '../DueList'
import { PageError, PageLoading } from '../parts'
import { RecordPaymentDialog } from '../RecordPaymentDialog'
import { RentalSheet } from '../RentalSheet'

const TITLE = 'Scadențe'

/** Chiriile de încasat pe contractele în curs: întâi restanțele, apoi ce vine. */
export function SrlDuesPage() {
  const { data, error, reload, today } = useFleet()
  const [collecting, setCollecting] = useState<Due | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const dues = data.rentals
    .filter(isRunning)
    .map((rental) => dueOf(rental, data.income, today))
    .filter((due): due is Due => due !== null)
    .sort((a, b) => a.day.localeCompare(b.day))
  const late = dues.filter((due) => due.state === 'late' || due.state === 'today')
  const next = dues.filter((due) => due.state !== 'late' && due.state !== 'today')
  const openRental = data.rentals.find((rental) => rental.id === openId) ?? null

  return (
    <Page>
      <PageHeader title={TITLE} />
      <Stats cols={3}>
        <Stat label="De încasat acum" value={<Money value={total(late)} decimals={0} unit={null} className={late.length > 0 ? 'p-neg' : undefined} />} unit="lei" />
        <Stat label="În următoarele 7 zile" value={<Money value={total(next.filter((due) => due.inDays <= 7))} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Contracte urmărite" value={dues.length} />
      </Stats>
      {late.length > 0 && (
        <Card title="De încasat" bare>
          <DueList dues={late} onCollect={setCollecting} onOpen={(due) => setOpenId(due.rental.id)} />
        </Card>
      )}
      <Card title="Urmează" bare>
        <DueList dues={next} onCollect={setCollecting} onOpen={(due) => setOpenId(due.rental.id)} />
      </Card>

      <RecordPaymentDialog
        open={collecting !== null}
        rentals={data.rentals}
        rentalId={collecting?.rental.id}
        amount={collecting?.amount}
        onClose={() => setCollecting(null)}
        onSaved={() => {
          setCollecting(null)
          reload()
        }}
      />
      <RentalSheet
        rental={openRental}
        due={dues.find((due) => due.rental.id === openId)}
        initialTab="payments"
        onClose={() => {
          setOpenId(null)
          reload()
        }}
      />
    </Page>
  )
}
