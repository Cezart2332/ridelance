import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuArrowUpRight, LuBell, LuCalendarClock, LuCar, LuChartColumn, LuFlaskConical, LuPlus, LuWallet } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import { Badge, Button, Card, Delta, Empty, Money, Page, PageHeader, Segmented, Stat, Stats } from '../../pfa-ui'
import { AttentionList } from '../AttentionList'
import { addDays, dayBuckets, dueOf, holdsCar, inRange, isRunning, monthBuckets, total, weekBuckets, type Due, type Income } from '../data/fleet'
import { movementsOf } from '../data/movements'
import { IS_SAMPLE, setSampleMode } from '../data/sampleMode'
import { useFleet, useSrlHome, type Fleet } from '../data/useFleet'
import { useWorkspace } from '../data/workspace'
import { DueList } from '../DueList'
import { FleetTile } from '../FleetTile'
import { IncomeChart } from '../IncomeChart'
import { MoneyTable } from '../MoneyTable'
import { PageError, PageLoading, Section } from '../parts'
import { RecordPaymentDialog } from '../RecordPaymentDialog'
import { useBalance } from '../useBalance'
import { WithdrawDialog } from '../WithdrawDialog'

const TITLE = 'Activitatea flotei'
const TILES = 4

type Period = 'days' | 'weeks' | 'months'

/** Acasă: banii, starea flotei, ce cere o acțiune, mașinile și ultimele mișcări. */
export function SrlHomePage() {
  const { data, error, reload, today } = useFleet()
  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />
  return <HomeContent fleet={data} today={today} reload={reload} />
}

function HomeContent({ fleet, today, reload }: { fleet: Fleet; today: string; reload: () => void }) {
  const { data: home } = useSrlHome()
  const [period, setPeriod] = useState<Period>('weeks')
  const [collecting, setCollecting] = useState<Due | null>(null)

  const buckets = useMemo(() => (period === 'days' ? dayBuckets(today) : period === 'weeks' ? weekBuckets(today, 8) : monthBuckets(today, 6)), [period, today])
  const running = fleet.rentals.filter(isRunning)
  const dues = running
    .map((rental) => dueOf(rental, fleet.income, today))
    .filter((due): due is Due => due !== null)
    .sort((a, b) => a.day.localeCompare(b.day))
  const deposits = running.reduce((sum, rental) => sum + rental.depositBani / 100, 0)
  const attention = home?.attention ?? []

  if (fleet.cars.length === 0) {
    return (
      <Page>
        <PageHeader title={TITLE} />
        <Card>
          <Empty
            icon={LuCar}
            title="Adaugă prima mașină"
            action={
              <div className="p-row p-row--wrap" style={{ marginTop: 6, justifyContent: 'center' }}>
                <Button variant="primary" icon={LuPlus} to={SRL_PATHS.addCar}>Mașină nouă</Button>
                <Button icon={LuFlaskConical} onClick={() => setSampleMode(true)}>Vezi cu date exemplu</Button>
              </div>
            }
          />
        </Card>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader title={TITLE} />

      <div className="p-srlhero">
        {IS_SAMPLE ? <WalletCard income={fleet.income} dues={dues} /> : <CollectedCard income={fleet.income} today={today} dues={dues} />}
        <Card
          title="Încasări din chirii"
          icon={LuChartColumn}
          aside={
            <Segmented<Period>
              label="Perioadă"
              value={period}
              onChange={setPeriod}
              options={[
                { value: 'days', label: '7 zile' },
                { value: 'weeks', label: '8 săpt.' },
                { value: 'months', label: '6 luni' },
              ]}
            />
          }
        >
          <IncomeChart income={fleet.income} buckets={buckets} height={176} />
        </Card>
      </div>

      <Stats cols={4}>
        <Stat label="Mașini în flotă" value={fleet.cars.length} />
        <Stat label="Anunțuri publicate" value={fleet.cars.filter((car) => car.listingStatus === 'Published').length} />
        <Stat label="Contracte active" value={running.length} />
        <Stat label="Garanții de restituit" value={<Money value={deposits} decimals={0} unit={null} />} unit="lei" />
      </Stats>

      <div className="p-grid p-grid--2">
        <Card title="În atenția ta" icon={LuBell} bare aside={<Button size="sm" variant="ghost" to={SRL_PATHS.alerts}>Toate</Button>}>
          <AttentionList items={attention.slice(0, 4)} />
        </Card>
        <Card title="Scadențe" icon={LuCalendarClock} bare aside={<Button size="sm" variant="ghost" to={SRL_PATHS.dues}>Toate</Button>}>
          <DueList dues={dues.slice(0, 4)} onCollect={setCollecting} compact />
        </Card>
      </div>

      <Section title="Flota" action={<Button size="sm" variant="ghost" to={SRL_PATHS.cars}>Toate mașinile</Button>}>
        <div className="p-fcars p-fcars--strip">
          {fleet.cars.slice(0, TILES).map((car) => (
            <FleetTile
              key={car.id}
              car={car}
              rental={fleet.rentals.find((rental) => rental.carId === car.id && holdsCar(rental)) ?? null}
              listing={car.listingStatus !== 'Published' ? <span className="p-fcar__flag"><Badge>Nepublicată</Badge></span> : undefined}
            />
          ))}
        </div>
      </Section>

      <Card title="Ultimele tranzacții" flush bare aside={<Button size="sm" variant="ghost" to={SRL_PATHS.transactions}>Toate</Button>}>
        <RecentMovements income={fleet.income} />
      </Card>

      <RecordPaymentDialog
        open={collecting !== null}
        rentals={fleet.rentals}
        rentalId={collecting?.rental.id}
        amount={collecting?.amount}
        onClose={() => setCollecting(null)}
        onSaved={() => {
          setCollecting(null)
          reload()
        }}
      />
    </Page>
  )
}

function RecentMovements({ income }: { income: Income[] }) {
  const workspace = useWorkspace()
  return <MoneyTable movements={movementsOf(income, IS_SAMPLE ? workspace.withdrawals : []).slice(0, 6)} empty="Nicio plată înregistrată încă." />
}

/** Ce urmează să intre: restanțele de acum și chiriile din următoarele 7 zile. */
function Expected({ dues }: { dues: Due[] }) {
  const late = total(dues.filter((due) => due.state === 'late' || due.state === 'today'))
  const soon = total(dues.filter((due) => due.state === 'upcoming' && due.inDays <= 7))
  if (late === 0 && soon === 0) return null
  return (
    <dl className="p-balance__next">
      {late > 0 && (
        <div>
          <dt>De încasat acum</dt>
          <dd><Money value={late} decimals={0} className="p-neg" /></dd>
        </div>
      )}
      {soon > 0 && (
        <div>
          <dt>În următoarele 7 zile</dt>
          <dd><Money value={soon} decimals={0} /></dd>
        </div>
      )}
    </dl>
  )
}

/** Contul real: cât s-a înregistrat ca încasat în ultimele 30 de zile, față de cele 30 dinainte. */
function CollectedCard({ income, today, dues }: { income: Income[]; today: string; dues: Due[] }) {
  const rent = income.filter((entry) => entry.kind === 'rent')
  const current = total(rent.filter((entry) => inRange(entry.day, { from: addDays(today, -29), to: today })))
  const previous = total(rent.filter((entry) => inRange(entry.day, { from: addDays(today, -59), to: addDays(today, -30) })))
  return (
    <section className="p-balance">
      <div className="p-balance__label">
        <LuWallet aria-hidden />
        Chirii încasate în 30 de zile
      </div>
      <div className="p-balance__value">
        <Money value={current} />
      </div>
      <Delta value={current} previous={previous} />
      <Expected dues={dues} />
      <div className="p-balance__actions">
        <Button variant="primary" to={`${SRL_PATHS.transactions}?actiune=incasare`} icon={LuPlus}>Încasare</Button>
        <Button to={SRL_PATHS.transactions}>Istoric</Button>
      </div>
    </section>
  )
}

/** Exemplul: soldul contului de plăți online, cu retragere. */
function WalletCard({ income, dues }: { income: Income[]; dues: Due[] }) {
  const workspace = useWorkspace()
  const [withdrawing, setWithdrawing] = useState(false)
  const balance = useBalance(income)
  return (
    <section className="p-balance">
      <div className="p-balance__label">
        <LuWallet aria-hidden />
        Sold disponibil
      </div>
      <div className="p-balance__value">
        <Money value={balance} />
      </div>
      <Link to={SRL_PATHS.payments} className="p-balance__state">
        <Badge tone={workspace.activation === 'active' ? 'pos' : 'warn'}>{workspace.activation === 'active' ? 'Plăți online active' : 'Plăți online inactive'}</Badge>
      </Link>
      <Expected dues={dues} />
      <div className="p-balance__actions">
        <Button variant="primary" icon={LuArrowUpRight} onClick={() => setWithdrawing(true)} disabled={balance <= 0 || workspace.activation !== 'active'}>Retrage bani</Button>
        <Button to={SRL_PATHS.wallet}>Istoric</Button>
      </div>
      <WithdrawDialog open={withdrawing} balance={balance} onClose={() => setWithdrawing(false)} />
    </section>
  )
}
