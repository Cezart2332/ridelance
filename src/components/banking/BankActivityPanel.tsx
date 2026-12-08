import { useEffect, useMemo, useState } from 'react'

import { LuChevronLeft, LuChevronRight, LuReceiptText } from 'react-icons/lu'

import { IconButton, Pagination, Segmented, Spinner } from '../dashboard/pfa-ui'
import {
  bankService,
  type BankActivityDto,
  type BankTransactionsDto,
} from '../../services/bank.service'
import {
  BANK_PERIOD_LABELS,
  isCurrent,
  rangeOf,
  shift,
  type BankPeriod,
  type BankPeriodKind,
} from './bankPeriod'

/**
 * Mișcările din cont pe o perioadă aleasă — ce se uită în locul extrasului de cont.
 *
 * Un singur panou pentru toate trei ecranele (PFA, SRL, contabil), fiindcă toate arată același
 * lucru și diferă doar prin al cui e contul. Contabilul primește `userId`-ul clientului; dreptul
 * de a-l citi se verifică pe server, pe legătura client–contabil.
 *
 * Perioada are patru trepte și se poate plimba înainte/înapoi. Ce pleacă spre server sunt două
 * date calendaristice și gruparea coloanelor — vezi `bankPeriod.ts`.
 */
export function BankActivityPanel({ userId, month }: { userId?: string; month?: string }) {
  // QA 22: pornește din luna aleasă în antetul paginii (`yyyy-MM`), nu din luna curentă.
  const [period, setPeriod] = useState<BankPeriod>(() => {
    const [year, monthNumber] = (month ?? '').split('-').map(Number)
    return { kind: 'month', anchor: year && monthNumber ? new Date(year, monthNumber - 1, 1) : new Date() }
  })
  const [page, setPage] = useState(1)

  const [activity, setActivity] = useState<BankActivityDto | null>(null)
  const [transactions, setTransactions] = useState<BankTransactionsDto | null>(null)
  const [loading, setLoading] = useState(true)

  const range = useMemo(() => rangeOf(period), [period])

  // Datele vechi rămân pe ecran cât se aduc cele noi: la schimbarea perioadei, un spinner în
  // locul cifrelor ar face tabelul să clipească la fiecare apăsare de săgeată.
  useEffect(() => {
    let cancelled = false

    Promise.all([
      bankService.getActivity({ from: range.from, to: range.to, bucket: range.bucket, userId }),
      bankService.getTransactions({
        from: range.from,
        to: range.to,
        page,
        pageSize: PAGE_SIZE,
        userId,
      }),
    ])
      .then(([summary, list]) => {
        if (cancelled) return
        setActivity(summary)
        setTransactions(list)
      })
      .catch(() => {
        if (cancelled) return
        setActivity(null)
        setTransactions(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [range.from, range.to, range.bucket, page, userId])

  const changeKind = (kind: BankPeriodKind) => {
    // Treapta nouă se ancorează în ziua de azi, nu în perioada de dinainte: altfel, sărind de la
    // „an" la „zi", ai ateriza pe 1 ianuarie fără să înțelegi de ce.
    setPeriod({ kind, anchor: new Date() })
    setPage(1)
  }

  const move = (steps: number) => {
    setPeriod((current) => shift(current, steps))
    setPage(1)
  }

  const net = (activity?.totalIn ?? 0) - (activity?.totalOut ?? 0)

  return (
    <div className="p-bankact">
      <div className="p-bankact__card">
        <div className="p-bankact__bar">
          <Segmented
            label="Perioada"
            value={period.kind}
            onChange={changeKind}
            options={(Object.keys(BANK_PERIOD_LABELS) as BankPeriodKind[]).map((kind) => ({ value: kind, label: BANK_PERIOD_LABELS[kind] }))}
          />

          <div className="p-bankact__nav">
            <IconButton icon={LuChevronLeft} label="Perioada anterioară" size="sm" onClick={() => move(-1)} />
            <strong>{range.label}</strong>
            <IconButton
              icon={LuChevronRight}
              label="Perioada următoare"
              title={isCurrent(period) ? 'Ești pe perioada curentă' : undefined}
              size="sm"
              onClick={() => move(1)}
              disabled={isCurrent(period)}
            />
          </div>
        </div>

        <div className="p-bankact__totals">
          <Total label="Încasări" value={activity?.totalIn ?? 0} tone="in" />
          <Total label="Cheltuieli" value={activity?.totalOut ?? 0} tone="out" />
          <Total label="Net" value={net} tone={net >= 0 ? 'in' : 'out'} />
          <Total label="Tranzacții" value={activity?.transactionCount ?? 0} tone="plain" />
        </div>

        {activity && activity.buckets.length > 0 && <ActivityChart activity={activity} />}

        {activity && activity.accounts.length > 0 && (
          <p className="p-bankact__accounts">
            {activity.accounts.map((a) => `${a.iban ?? 'Cont'}${a.currency ? ` · ${a.currency}` : ''}`).join('  ·  ')}
            {' — ultima sincronizare: '}
            {formatDateTime(activity.accounts[0].lastSyncedAtUtc)}
          </p>
        )}
      </div>

      <div className="p-bankact__card p-bankact__card--flush">
        <div className="p-bankact__head">
          <LuReceiptText aria-hidden />
          <strong>Tranzacții</strong>
        </div>

        {loading ? (
          <div className="p-bankact__state">
            <Spinner size="lg" />
          </div>
        ) : !transactions || transactions.items.length === 0 ? (
          <div className="p-bankact__state">
            <LuReceiptText aria-hidden className="p-bankact__empty-icon" />
            <p>Nicio tranzacție în perioada aleasă.</p>
          </div>
        ) : (
          <div className="p-bankact__scroll">
            <div className="p-bankact__list">
              {transactions.items.map((tx) => {
                const isCredit = tx.amount >= 0
                return (
                  <div key={tx.id} className="p-bankact__tx">
                    <span className="p-bankact__date p-num">{formatDate(tx.bookingDate)}</span>
                    <span className="p-bankact__who">
                      <strong className="p-ellipsis">{tx.counterpartyName || tx.remittanceInfo || 'Tranzacție'}</strong>
                      {tx.counterpartyName && tx.remittanceInfo && <small className="p-ellipsis">{tx.remittanceInfo}</small>}
                    </span>
                    {tx.isPending && <span className="p-bankact__pending">În procesare</span>}
                    <span className={isCredit ? 'p-bankact__amount is-in p-num' : 'p-bankact__amount p-num'}>
                      {isCredit ? '+' : ''}
                      {formatMoney(tx.amount, tx.currency)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {transactions && transactions.totalCount > PAGE_SIZE && (
          <div className="p-bankact__pager">
            <Pagination count={Math.ceil(transactions.totalCount / PAGE_SIZE)} page={page} onChange={setPage} />
          </div>
        )}
      </div>
    </div>
  )
}

const PAGE_SIZE = 25

const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('ro-RO', {
    style: 'currency',
    currency: currency || 'RON',
    maximumFractionDigits: 2,
  }).format(amount)

const formatDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '—'

const formatDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' }) : 'încă niciodată'

function Total({ label, value, tone }: { label: string; value: number; tone: 'in' | 'out' | 'plain' }) {
  return (
    <div className="p-bankact__total">
      <span>{label}</span>
      <strong className={`p-num is-${tone}`}>{tone === 'plain' ? value : formatMoney(value, 'RON')}</strong>
    </div>
  )
}

/**
 * Coloane simple, desenate cu div-uri: două bare per felie de timp, intrări și ieșiri.
 *
 * Fără bibliotecă de grafice — atât are de arătat, iar una nouă ar însemna un pachet în plus
 * pentru patru dreptunghiuri.
 */
function ActivityChart({ activity }: { activity: BankActivityDto }) {
  const peak = Math.max(...activity.buckets.map((b) => Math.max(b.in, b.out)), 1)

  return (
    <div className="p-bankact__scroll p-bankact__chart-wrap">
      <div className="p-bankact__chart" style={{ minWidth: activity.buckets.length * 22 }}>
        {activity.buckets.map((bucket) => (
          <div key={bucket.start} className="p-bankact__col" title={`${formatDate(bucket.start)} · +${formatMoney(bucket.in, 'RON')} / −${formatMoney(bucket.out, 'RON')}`}>
            <span className="is-in" style={{ height: `${Math.max(2, (bucket.in / peak) * 100)}%` }} />
            <span className="is-out" style={{ height: `${Math.max(2, (bucket.out / peak) * 100)}%` }} />
          </div>
        ))}
      </div>
    </div>
  )
}
