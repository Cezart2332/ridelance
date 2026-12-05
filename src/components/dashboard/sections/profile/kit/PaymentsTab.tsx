import { useEffect, useState } from 'react'
import { LuReceipt } from 'react-icons/lu'

import { stripeService, subscriptionPlansFor } from '../../../../../services/stripe.service'
import { cycleLabel, formatRomanianDate } from '../../../../../utils/billing'
import { Card, Empty, Loading, Status, type Tone } from '../../../pfa-ui'

type PaymentStatus = 'paid' | 'pending' | 'scheduled' | 'failed' | 'refunded'
interface Payment {
  id: string
  date: Date
  amount: string
  description: string
  status: PaymentStatus
  failureReason?: string | null
}

const STATUS: Record<PaymentStatus, { label: string; tone: Tone }> = {
  paid: { label: 'Plătit', tone: 'pos' },
  pending: { label: 'În procesare', tone: 'neutral' },
  scheduled: { label: 'Programat', tone: 'accent' },
  failed: { label: 'Eșuat', tone: 'neg' },
  refunded: { label: 'Rambursat', tone: 'neutral' },
}

/** Plățile abonamentului, cu următoarea plată programată deasupra. */
export function PaymentsTab() {
  const [payments, setPayments] = useState<Payment[] | null>(null)

  useEffect(() => {
    Promise.all([stripeService.getSubscriptionStatus(), stripeService.getPaymentHistory(1, 100)])
      .then(([status, history]) => {
        const list: Payment[] = history.map((item) => {
          const s = item.status.toLowerCase()
          const st: PaymentStatus = s === 'pending' ? 'pending' : s === 'failed' ? 'failed' : s === 'refunded' ? 'refunded' : 'paid'
          return { id: item.id, date: new Date(item.createdAtUtc), amount: `${item.amountBani / 100} lei`, description: item.description, status: st, failureReason: item.failureReason ?? null }
        })
        if (status?.nextBillingDateUtc && (status.status === 'Active' || status.status === 'ActivePendingBilling')) {
          const plan = subscriptionPlansFor(status.billingCycle === 'Annual' ? 'annual' : 'monthly').find((p) => p.key === (status.pendingPlan || status.plan))
          list.push({
            id: 'scheduled',
            date: new Date(status.nextBillingDateUtc),
            amount: plan?.price ?? '—',
            description: `${plan?.title ?? 'Abonament RIDElance'} · ${cycleLabel(status.billingCycle)}`,
            status: 'scheduled',
          })
        }
        setPayments(list.sort((a, b) => b.date.getTime() - a.date.getTime()))
      })
      .catch(() => setPayments([]))
  }, [])

  if (payments === null) return <Loading />

  return (
    <Card title="Plăți" meta={payments.length ? String(payments.length) : undefined} flush bare>
      {payments.length === 0 ? (
        <Empty icon={LuReceipt} title="Nicio plată încă" />
      ) : (
        <div className="p-table-wrap">
        <table className="p-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Descriere</th>
              <th>Status</th>
              <th className="p-r">Sumă</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="p-nowrap p-num">{formatRomanianDate(p.date)}</td>
                <td>
                  {p.description}
                  {p.status === 'failed' && p.failureReason && <div className="p-xs" style={{ color: 'var(--neg)' }}>{p.failureReason}</div>}
                </td>
                <td>
                  <Status tone={STATUS[p.status].tone}>{STATUS[p.status].label}</Status>
                </td>
                <td className="p-r p-num p-strong p-nowrap">{p.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </Card>
  )
}
