import { useCallback, useEffect, useState } from 'react'
import { LuArrowRight, LuCircleAlert, LuCreditCard, LuFileCheck2, LuInbox } from 'react-icons/lu'

import { Badge, Bar, Button, Card, DateInput, Empty, Note, Page, PageHeader, Select, Skeleton, Stat, Stats, Status, Tabs, type Tone } from '../../../components/dashboard/pfa-ui'
import { adminOverviewService, type AdminOverviewData, type AdminOverviewFilters, type AdminPaymentRow, type AdminPeriodPreset } from '../../../services/adminOverview.service'
import { useClients } from '../clients/clientsStore'
import { clientName, formatBani, formatDateTime, matchesFilter, relativeTime, type ClientSummary } from '../clients/clientModel'
import { TasksCard } from './TasksCard'

const PERIODS: { value: AdminPeriodPreset; label: string }[] = [
  { value: 'today', label: 'Azi' },
  { value: '7d', label: 'Ultimele 7 zile' },
  { value: 'current_month', label: 'Luna aceasta' },
  { value: 'last_month', label: 'Luna trecută' },
  { value: 'custom', label: 'Interval' },
]

const lei = (bani: number) => formatBani(bani)

function paymentTone(status: string): Tone {
  const value = status.toLowerCase()
  if (value.includes('eșu') || value.includes('fail') || value.includes('refuz')) return 'neg'
  if (value.includes('așteapt') || value.includes('pending')) return 'warn'
  if (value.includes('ramburs') || value.includes('refund')) return 'neutral'
  return 'pos'
}

function PaymentsTable({ rows }: { rows: AdminPaymentRow[] }) {
  if (!rows.length) return <Empty title="Nicio plată în perioada aleasă" />
  return (
    <div className="p-table-wrap">
      <table className="p-table p-table--compact">
        <thead>
          <tr>
            <th>Client</th>
            <th className="a-hide-md">Produs</th>
            <th className="p-r">Sumă</th>
            <th>Stare</th>
            <th className="a-hide-lg">Data</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 12).map((row) => (
            <tr key={row.id}>
              <td className="p-strong p-ellipsis" style={{ maxWidth: 220 }}>{row.client}</td>
              <td className="a-hide-md p-muted p-ellipsis" style={{ maxWidth: 220 }}>{row.productOrService}</td>
              <td className="p-r p-num p-nowrap">{lei(row.amountBani)}</td>
              <td>
                <Status tone={paymentTone(row.status)}>{row.status}</Status>
              </td>
              <td className="a-hide-lg p-subtle p-nowrap">{formatDateTime(row.dateUtc)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * „Acasă”: ce e de făcut acum și cum merge platforma. Înlocuiește „Privire de ansamblu” (cinci
 * taburi, opt filtre, o listă de carduri cu aceiași clienți ca în „Clienți”) și „Sarcini”.
 */
export function AdminHome({ onOpenClient, onOpenTab }: { onOpenClient: (client: Pick<ClientSummary, 'userId'>) => void; onOpenTab: (tab: string, extra?: string) => void }) {
  const { clients, loaded } = useClients()
  const [filters, setFilters] = useState<AdminOverviewFilters>({ periodPreset: 'current_month' })
  const [data, setData] = useState<AdminOverviewData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [payments, setPayments] = useState<'recent' | 'failed' | 'services'>('recent')
  const [openTasks, setOpenTasks] = useState(0)
  const onTaskCount = useCallback((count: number) => setOpenTasks(count), [])

  useEffect(() => {
    let cancelled = false
    if (filters.periodPreset === 'custom' && (!filters.dateFrom || !filters.dateTo)) return undefined
    adminOverviewService
      .getOverview(filters)
      .then((result) => {
        if (cancelled) return
        setData(result)
        setError(null)
      })
      .catch(() => !cancelled && setError('Nu am putut încărca cifrele platformei.'))
    return () => {
      cancelled = true
    }
  }, [filters])

  const awaiting = clients.filter((client) => matchesFilter(client, 'todo')).sort((a, b) => (b.lastActivityAtUtc ?? '').localeCompare(a.lastActivityAtUtc ?? ''))
  const k = data?.financialKpis
  const maxCategory = Math.max(1, ...(data?.revenueCategories.map((item) => item.amountBani) ?? [1]))

  return (
    <Page>
      <PageHeader
        title="Acasă"
        actions={
          <div className="p-filters" style={{ margin: 0 }}>
            <Select aria-label="Perioada" value={filters.periodPreset} options={PERIODS} onValueChange={(value) => setFilters((current) => ({ ...current, periodPreset: value as AdminPeriodPreset }))} />
            {filters.periodPreset === 'custom' && (
              <>
                <DateInput aria-label="De la" value={filters.dateFrom ?? ''} max={filters.dateTo} onChange={(value) => setFilters((current) => ({ ...current, dateFrom: value }))} style={{ width: 150 }} />
                <DateInput aria-label="Până la" value={filters.dateTo ?? ''} min={filters.dateFrom} onChange={(value) => setFilters((current) => ({ ...current, dateTo: value }))} style={{ width: 150 }} />
              </>
            )}
          </div>
        }
      />

      {error && <Note tone="neg">{error}</Note>}

      <Stats cols={4}>
        <Stat label="Încasări" value={k ? lei(k.totalCurrentMonthRevenueBani) : <Skeleton h={26} w={110} />} />
        <Stat label="Recurent lunar" value={k ? lei(k.estimatedMonthlyRecurringRevenueBani) : <Skeleton h={26} w={110} />} />
        <Stat label="Plăți eșuate" value={k ? <span className={k.failedPayments ? 'p-neg' : undefined}>{k.failedPayments}</span> : <Skeleton h={26} w={40} />} />
        <Stat label="Clienți activi" value={data ? data.pfaStats.active + (data.srlStats?.active ?? 0) : <Skeleton h={26} w={40} />} />
      </Stats>

      <div className="p-grid p-grid--main">
        <div className="p-stack">
          <Card title="De verificat" icon={LuFileCheck2} aside={awaiting.length > 0 && <Button variant="link" size="sm" iconRight={LuArrowRight} onClick={() => onOpenTab('clienti', 'filtru=todo')}>Toți {awaiting.length}</Button>} bare>
            {!loaded ? (
              <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
                <Skeleton h={36} />
                <Skeleton h={36} />
              </div>
            ) : awaiting.length === 0 ? (
              <Empty icon={LuInbox} title="Niciun dosar nu așteaptă" />
            ) : (
              <ul className="p-list p-list--hover">
                {awaiting.slice(0, 6).map((client) => (
                  <li key={client.id} style={{ padding: 0 }}>
                    <button type="button" className="a-queue" onClick={() => onOpenClient(client)}>
                      <span className="p-strong p-ellipsis">{clientName(client)}</span>
                      <span className="p-subtle p-small p-nowrap">{relativeTime(client.lastActivityAtUtc)}</span>
                      <LuArrowRight aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            bare
            title="Plăți"
            icon={LuCreditCard}
            aside={
              <Tabs label="Plăți" value={payments} onChange={setPayments} items={[
                { value: 'recent', label: 'Recente' },
                { value: 'failed', label: 'Eșuate', count: data?.failedPayments.length, warn: true },
                { value: 'services', label: 'Servicii' },
              ]} />
            }
          >
            {!data ? (
              <div style={{ padding: 16 }}>
                <Skeleton h={120} />
              </div>
            ) : payments === 'services' ? (
              data.serviceSales.length === 0 ? (
                <Empty title="Niciun serviciu vândut în perioada aleasă" />
              ) : (
                <div className="p-table-wrap">
                  <table className="p-table p-table--compact">
                    <thead>
                      <tr>
                        <th>Client</th>
                        <th>Serviciu</th>
                        <th className="p-r">Preț</th>
                        <th className="a-hide-md">Plată</th>
                        <th className="a-hide-lg">Livrare</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.serviceSales.slice(0, 12).map((row) => (
                        <tr key={row.id}>
                          <td className="p-strong">{row.client}</td>
                          <td className="p-muted">{row.service}</td>
                          <td className="p-r p-num p-nowrap">{lei(row.priceBani)}</td>
                          <td className="a-hide-md">
                            <Status tone={paymentTone(row.paymentStatus)}>{row.paymentStatus}</Status>
                          </td>
                          <td className="a-hide-lg p-subtle">{row.deliveryStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <PaymentsTable rows={payments === 'failed' ? data.failedPayments : data.recentPayments} />
            )}
          </Card>

          <TasksCard onOpenClient={(userId) => onOpenClient({ userId })} onCount={onTaskCount} />
        </div>

        <div className="p-stack">
          <Card title="Atenție">
            <ul className="a-alerts">
              <li>
                <span>Dosare de verificat</span>
                <Badge tone={awaiting.length ? 'warn' : undefined}>{awaiting.length}</Badge>
              </li>
              <li>
                <span>Apeluri de făcut</span>
                <Badge tone={openTasks ? 'warn' : undefined}>{openTasks}</Badge>
              </li>
              <li>
                <button type="button" className="a-textlink" onClick={() => onOpenTab('masini', 'section=validare')}>
                  Anunțuri auto de validat
                </button>
                <Badge tone={data?.carStats.pendingReview ? 'warn' : undefined}>{data?.carStats.pendingReview ?? '—'}</Badge>
              </li>
              <li>
                <span>Clienți blocați</span>
                <Badge tone={data?.pfaStats.clientBlocked ? 'neg' : undefined}>{data?.pfaStats.clientBlocked ?? '—'}</Badge>
              </li>
              <li>
                <span>Abonamente cu plată eșuată</span>
                <Badge tone={data && data.pfaStats.failedPayment + (data.srlStats?.failedPayment ?? 0) > 0 ? 'neg' : undefined}>
                  {data ? data.pfaStats.failedPayment + (data.srlStats?.failedPayment ?? 0) : '—'}
                </Badge>
              </li>
            </ul>
          </Card>

          <Card title="Venituri pe categorii">
            {!data ? (
              <Skeleton h={120} />
            ) : data.revenueCategories.length === 0 ? (
              <p className="p-subtle">Nicio încasare în perioada aleasă.</p>
            ) : (
              <ul className="a-bars">
                {data.revenueCategories.map((item) => (
                  <li key={item.label}>
                    <div className="p-row p-row--between">
                      <span className="p-ellipsis">{item.label}</span>
                      <span className="p-num p-strong p-nowrap">{lei(item.amountBani)}</span>
                    </div>
                    <Bar parts={[{ value: item.amountBani, color: 'var(--brand)' }, { value: maxCategory - item.amountBani, color: 'transparent' }]} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Clienți">
            {!data ? (
              <Skeleton h={120} />
            ) : (
              <dl className="a-facts a-facts--stack">
                <div><dt>PFA în onboarding</dt><dd className="p-num">{data.pfaStats.inOnboarding}</dd></div>
                <div><dt>PFA activi</dt><dd className="p-num">{data.pfaStats.active}</dd></div>
                <div><dt>PFA inactivi</dt><dd className="p-num">{data.pfaStats.inactive}</dd></div>
                <div><dt>SRL activi</dt><dd className="p-num">{data.srlStats?.active ?? 0}</dd></div>
                <div><dt>SRL în onboarding</dt><dd className="p-num">{data.srlStats?.inOnboarding ?? 0}</dd></div>
                <div><dt>Mașini publicate</dt><dd className="p-num">{data.carStats.paidActive} / {data.carStats.totalListed}</dd></div>
                <div><dt>Lead-uri auto</dt><dd className="p-num">{data.carStats.leadsGenerated}</dd></div>
              </dl>
            )}
          </Card>

          {data?.isFallback && (
            <Note tone="warn" icon={LuCircleAlert}>
              Cifre aproximative: serverul de raportare nu a răspuns.
            </Note>
          )}
        </div>
      </div>
    </Page>
  )
}
