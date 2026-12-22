import { useCallback, useEffect, useState } from 'react'
import { LuCalendarClock, LuCalendarDays, LuTrophy, LuUsers } from 'react-icons/lu'

import { DateField } from '../../components/common/DateField'
import {
  Badge,
  Button,
  Card,
  Dialog,
  Empty,
  Money,
  Note,
  Page,
  PageHeader,
  Search,
  Segmented,
  Skeleton,
  Stat,
  Stats,
  Status,
  formatMoney,
  formatNumber,
} from '../../components/dashboard/pfa-ui'
import {
  developerRewardsService,
  type DeveloperRewards,
  type RewardBonus,
  type RewardClientType,
  type RewardDueQuarter,
  type RewardLine,
  type RewardPayout,
} from '../../services/developerRewards.service'
import { getErrorMessage } from '../../utils/errorHandler'

/**
 * Developer Rewards: ce a câștigat developerul din abonamentele clienților noi. Tot calculul e pe
 * server; aici se vede câștigatul, separat de estimări, și se marchează trimestrele plătite.
 */

const REFRESH_MS = 60_000

const day = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.')
const quarterName = (item: { year: number; quarter: number }) => `T${item.quarter} ${item.year}`
const percent = (rate: number) => `${formatNumber(rate * 100, 0)}%`
const lei = (bani: number) => formatMoney(bani / 100)
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' }).format(new Date())
const bonuses = (count: number) => (count === 1 ? '1 bonus' : `${count} bonusuri`)
const kindName = (kind: RewardLine['kind']) => (kind === 'RETENTION' ? '12 luni' : '3 luni')

export function DeveloperRewardsPage() {
  const [data, setData] = useState<DeveloperRewards | null>(null)
  const [error, setError] = useState('')
  const [dating, setDating] = useState(false)
  const [paying, setPaying] = useState<RewardDueQuarter | null>(null)
  const [viewing, setViewing] = useState<RewardDueQuarter | RewardPayout | null>(null)

  const load = useCallback(
    () =>
      developerRewardsService.get().then(
        (next) => {
          setData(next)
          setError('')
        },
        (cause) => setError(getErrorMessage(cause, 'Nu am putut încărca recompensele.')),
      ),
    [],
  )

  // O plată nouă a unui client apare singură, fără reîncărcarea paginii.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load()
    }
    void load()
    const timer = window.setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load])

  return (
    <Page>
      <PageHeader
        title="Developer Rewards"
        actions={
          data?.startDate && (
            <Button icon={LuCalendarDays} onClick={() => setDating(true)} aria-label="Modifică data înțelegerii">
              {day(data.startDate)} – {day(data.lastRegistrationDay)}
            </Button>
          )
        }
      />

      {error && (
        <Note tone="neg" actions={<Button size="sm" onClick={() => void load()}>Reîncearcă</Button>}>
          {error}
        </Note>
      )}

      {!data ? (
        !error && (
          <div className="p-stack">
            <Skeleton h={86} r={12} />
            <Skeleton h={180} r={12} />
          </div>
        )
      ) : (
        <>
          {data.startDate ? (
            <Report data={data} onPay={setPaying} onView={setViewing} />
          ) : (
            <Card>
              <Empty
                icon={LuCalendarClock}
                title="Data înțelegerii nu e stabilită"
                action={
                  <Button variant="primary" onClick={() => setDating(true)}>
                    Stabilește data
                  </Button>
                }
              >
                Niciun client nu e eligibil până atunci.
              </Empty>
            </Card>
          )}
          {(data.startDate || data.payouts.length > 0) && <Payouts payouts={data.payouts} onView={setViewing} />}
        </>
      )}

      {dating && data && (
        <StartDateDialog
          data={data}
          onClose={() => setDating(false)}
          onSaved={(next) => {
            setData(next)
            setDating(false)
          }}
        />
      )}
      {paying && (
        <PayDialog
          quarter={paying}
          onClose={() => setPaying(null)}
          onSaved={(next) => {
            setData(next)
            setPaying(null)
          }}
          onRefused={() => void load()}
        />
      )}
      {viewing && <LinesDialog item={viewing} onClose={() => setViewing(null)} />}
    </Page>
  )
}

function Report({ data, onPay, onView }: { data: DeveloperRewards; onPay: (quarter: RewardDueQuarter) => void; onView: (quarter: RewardDueQuarter) => void }) {
  return (
    <>
      <Stats cols={4}>
        <Stat label="Câștigat" value={<Money value={data.earnedBani / 100} />} />
        <Stat label="De plată" value={<Money value={data.dueBani / 100} />} />
        <Stat label="Plătit" value={<Money value={data.paidBani / 100} />} />
        <Stat label="Clienți eligibili" value={data.clients.length} />
      </Stats>

      <div className="p-grid p-grid--main">
        <Card title="De plată" bare>
          {data.due.length === 0 ? (
            <div className="p-tableempty">Nimic de plată</div>
          ) : (
            <ul className="p-list" aria-label="De plată">
              {data.due.map((quarter) => (
                <li key={quarterName(quarter)} className="a-rewards__quarter">
                  <div className="p-item__main">
                    <div className="p-row" style={{ gap: 8 }}>
                      <span className="p-strong">{quarterName(quarter)}</span>
                      {!quarter.canPay && <Badge>În curs</Badge>}
                    </div>
                    <button type="button" className="p-btn p-btn--link p-btn--sm" style={{ padding: 0, height: 'auto' }} onClick={() => onView(quarter)}>
                      {bonuses(quarter.lines.length)}
                    </button>
                  </div>
                  <span className="p-num p-strong p-nowrap">{lei(quarter.amountBani)}</span>
                  {quarter.canPay && (
                    <Button size="sm" variant="primary" onClick={() => onPay(quarter)}>
                      Marchează plătit
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Estimări" variant="dashed" aside={<span className="p-num p-strong p-muted">{lei(data.estimatedBani)}</span>} bare>
          {data.estimates.length === 0 ? (
            <div className="p-tableempty">Nicio estimare</div>
          ) : (
            <ul className="p-list" aria-label="Estimări">
              {data.estimates.map((item) => (
                <li key={quarterName(item)}>
                  <span className="p-item__main p-muted">{quarterName(item)}</span>
                  <span className="p-small p-subtle">{bonuses(item.bonuses)}</span>
                  <span className="p-num p-muted p-nowrap">{lei(item.amountBani)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Reguli" bare>
        <div className="p-table-wrap">
          <table className="p-table">
            <thead>
              <tr>
                <th>Din încasări</th>
                <th className="p-r">Bonusuri</th>
                <th className="p-r">Câștigat</th>
              </tr>
            </thead>
            <tbody>
              {data.rules.map((rule) => (
                <tr key={`${rule.kind}-${rule.clientType}`}>
                  <td>
                    <span className="p-strong">{rule.clientType ?? 'Retenție'}</span> · {percent(rule.rate)}, {rule.kind === 'RETENTION' ? 'primul an' : `primele ${rule.months} luni`}
                  </td>
                  <td className="p-r p-num">{rule.clients}</td>
                  <td className="p-r p-num p-strong p-nowrap">{lei(rule.earnedBani)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Clients data={data} />
    </>
  )
}

function Clients({ data }: { data: DeveloperRewards }) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | RewardClientType>('all')
  const query = search.trim().toLocaleLowerCase('ro')
  const rows = data.clients.filter((client) => (type === 'all' || client.type === type) && client.name.toLocaleLowerCase('ro').includes(query))

  return (
    <Card title="Clienți eligibili" aside={data.registeredWithoutPayment > 0 && <Badge>{data.registeredWithoutPayment} fără plată</Badge>} bare>
      {data.clients.length === 0 ? (
        <Empty icon={LuUsers} title="Niciun client eligibil încă" />
      ) : (
        <>
          <div className="p-tablebar p-tablebar--pad">
            <Search value={search} onChange={setSearch} placeholder="Caută client" />
            <Segmented
              label="Tipul clientului"
              value={type}
              onChange={setType}
              options={[
                { value: 'all', label: 'Toți' },
                { value: 'PFA', label: 'PFA' },
                { value: 'SRL', label: 'SRL' },
              ]}
            />
          </div>
          {rows.length === 0 ? (
            <div className="p-tableempty">Niciun client nu corespunde căutării</div>
          ) : (
            <div className="p-table-wrap">
              <table className="p-table a-rewards" aria-label="Clienți eligibili">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Înregistrat</th>
                    <th>Luni plătite</th>
                    <th className="p-r">3 luni</th>
                    <th className="p-r">12 luni</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((client) => (
                    <tr key={client.userId}>
                      <td>
                        <div className="p-row p-row--wrap" style={{ gap: 6 }}>
                          <span className="p-strong" style={{ overflowWrap: 'anywhere' }}>{client.name}</span>
                          <Badge>{client.type}</Badge>
                        </div>
                      </td>
                      <td className="p-muted p-nowrap" data-label="Înregistrat">{day(client.registeredOn)}</td>
                      <td className="p-num" data-label="Luni plătite">{client.paidMonths}</td>
                      <td className="p-r" data-label="3 luni"><BonusCell bonus={client.first} /></td>
                      <td className="p-r" data-label="12 luni"><BonusCell bonus={client.retention} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function BonusCell({ bonus }: { bonus: RewardBonus }) {
  if (bonus.state === 'STOPPED') return <span className="p-subtle">—</span>
  const won = bonus.state !== 'ESTIMATED'
  return (
    <span className="a-rewards__bonus">
      <span className={won ? 'p-num p-strong p-nowrap' : 'p-num p-subtle p-nowrap'}>{lei(bonus.amountBani)}</span>
      <Status tone={bonus.state === 'PAID' ? 'pos' : won ? 'accent' : 'neutral'}>
        {bonus.state === 'PAID' ? 'Plătit' : won ? 'Câștigat' : 'Estimat'}
        {bonus.reachedOn && ` · ${day(bonus.reachedOn)}`}
      </Status>
    </span>
  )
}

function Payouts({ payouts, onView }: { payouts: RewardPayout[]; onView: (payout: RewardPayout) => void }) {
  return (
    <Card title="Istoricul plăților" bare>
      {payouts.length === 0 ? (
        <Empty icon={LuTrophy} title="Nicio plată încă" />
      ) : (
        <ul className="p-list" aria-label="Istoricul plăților">
          {payouts.map((payout) => (
            <li key={quarterName(payout)}>
              <div className="p-item__main">
                <div className="p-strong">{quarterName(payout)}</div>
                <button type="button" className="p-btn p-btn--link p-btn--sm" style={{ padding: 0, height: 'auto' }} onClick={() => onView(payout)}>
                  {bonuses(payout.lines.length)}
                </button>
              </div>
              <Status tone="pos">Plătit · {day(payout.paidOn)}</Status>
              <span className="p-num p-strong p-nowrap">{lei(payout.amountBani)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function LinesDialog({ item, onClose }: { item: RewardDueQuarter | RewardPayout; onClose: () => void }) {
  return (
    <Dialog open onClose={onClose} width={560} title={`${quarterName(item)} · ${lei(item.amountBani)}`} footer={<Button onClick={onClose}>Gata</Button>}>
      <ul className="p-list a-rewards__lines" aria-label="Bonusuri">
        {item.lines.map((line) => (
          <li key={`${line.userId}-${line.kind}`}>
            <div className="p-item__main">
              <div className="p-row p-row--wrap" style={{ gap: 6 }}>
                <span className="p-strong" style={{ overflowWrap: 'anywhere' }}>{line.clientName}</span>
                <Badge>{line.clientType}</Badge>
              </div>
              <div className="p-small p-muted">
                {kindName(line.kind)} · {day(line.reachedOn)} · {percent(line.rate)} din {lei(line.collectedBani)}
              </div>
            </div>
            <span className="p-num p-strong p-nowrap">{lei(line.amountBani)}</span>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}

function StartDateDialog({ data, onClose, onSaved }: { data: DeveloperRewards; onClose: () => void; onSaved: (next: DeveloperRewards) => void }) {
  const [date, setDate] = useState(data.startDate ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    if (!date || busy) return
    setBusy(true)
    setError('')
    try {
      onSaved(await developerRewardsService.setStartDate(date))
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut salva data.'))
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      width={400}
      title="Data înțelegerii"
      onSubmit={() => void save()}
      footer={
        <>
          <Button onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit" loading={busy} disabled={!date}>
            Salvează
          </Button>
        </>
      }
    >
      <div className="p-stack">
        <DateField label="Clienți înregistrați din" value={date} onChange={setDate} maxDate={data.lastRegistrationDay} fullWidth />
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}

function PayDialog({ quarter, onClose, onSaved, onRefused }: { quarter: RewardDueQuarter; onClose: () => void; onSaved: (next: DeveloperRewards) => void; onRefused: () => void }) {
  const [paidOn, setPaidOn] = useState(today)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pay = async () => {
    if (!paidOn || busy) return
    setBusy(true)
    setError('')
    try {
      onSaved(await developerRewardsService.pay(quarter, paidOn))
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut salva plata.'))
      setBusy(false)
      // Suma sau trimestrul s-au putut schimba între timp.
      onRefused()
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      width={400}
      title={`${quarterName(quarter)} · ${lei(quarter.amountBani)}`}
      onSubmit={() => void pay()}
      footer={
        <>
          <Button onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit" loading={busy} disabled={!paidOn}>
            Marchează plătit
          </Button>
        </>
      }
    >
      <div className="p-stack">
        <DateField label="Data plății" value={paidOn} onChange={setPaidOn} minDate={quarter.endsOn} maxDate={today()} fullWidth />
        <p className="p-small p-muted" style={{ margin: 0 }}>Suma rămâne blocată după marcare.</p>
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}
