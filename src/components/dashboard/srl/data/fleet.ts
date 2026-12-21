import type { Car } from '../../../../services/cars.service'
import type { MaintenanceEntry } from '../../../../services/maintenance.service'
import type { PaymentMethod, RentalPayment } from '../../../../services/payments.service'
import type { Rental, Tenant } from '../../../../services/rentals.service'

/**
 * Calculele comune ale paginilor SRL, peste datele de pe server. Funcții simple, fără React: Acasă,
 * Situația financiară, Tranzacțiile și Scadențele citesc aceleași reguli, deci nu se pot contrazice.
 */

export const DAY_MS = 86_400_000
export const WEEK_DAYS = 7

/** Ziua locală a unei date ISO, `aaaa-ll-zz`. */
export function dayOf(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const atNoon = (day: string) => new Date(`${day}T12:00:00`)
export const addDays = (day: string, count: number): string => dayOf(new Date(atNoon(day).getTime() + count * DAY_MS))
export const daysBetween = (from: string, to: string): number => Math.round((atNoon(to).getTime() - atNoon(from).getTime()) / DAY_MS)

export const formatDay = (iso: string, withYear = true): string =>
  (iso.length === 10 ? atNoon(iso) : new Date(iso)).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) })

export const isRunning = (rental: Rental): boolean => rental.status === 'active' || rental.status === 'ending_soon'
/** O închiriere ține mașina cât timp nu s-a încheiat și nu s-a anulat. */
export const holdsCar = (rental: Rental): boolean => rental.status !== 'completed' && rental.status !== 'cancelled'

export const carName = (car: Pick<Car, 'brand' | 'model'>): string => `${car.brand} ${car.model}`

/** An, motorizare, număr: ce identifică mașina dintr-o privire. */
export const carSpecs = (car: Car): string => [car.year, car.engine, car.details?.plateNumber || 'fără număr'].join(' · ')

/* ── Încasări ────────────────────────────────────────────────────────────── */

export type IncomeKind = 'rent' | 'deposit'

/** O plată înregistrată pe o închiriere, cu mașina și clientul ei. Sumele sunt în lei. */
export interface Income {
  id: string
  kind: IncomeKind
  amount: number
  day: string
  method: PaymentMethod
  notes: string | null
  rental: Rental
}

export const METHOD_LABEL: Record<PaymentMethod, string> = { Card: 'Card', Cash: 'Numerar', BankTransfer: 'Virament', Other: 'Altă metodă' }

/** Garanția nu e venit: se dă înapoi. Se recunoaște după mențiunea plății. */
export const DEPOSIT_NOTE = 'Garanție'
const isDeposit = (payment: RentalPayment) => /^garan[țţt]ie/i.test(payment.notes?.trim() ?? '')

export function toIncome(rental: Rental, payments: RentalPayment[]): Income[] {
  return payments.map((payment) => ({
    id: payment.id,
    kind: isDeposit(payment) ? 'deposit' : 'rent',
    amount: payment.amountBani / 100,
    day: dayOf(payment.paidOnUtc),
    method: payment.method,
    notes: payment.notes,
    rental,
  }))
}

export const total = (items: readonly { amount: number }[]): number => items.reduce((sum, item) => sum + item.amount, 0)

/* ── Perioade ────────────────────────────────────────────────────────────── */

export interface Bucket {
  key: string
  label: string
  from: string
  to: string
}

/** Ultimele `count` zile, câte o coloană pe zi. */
export function dayBuckets(today: string, count = 7): Bucket[] {
  return Array.from({ length: count }, (_, index) => {
    const day = addDays(today, index - count + 1)
    return { key: day, from: day, to: day, label: atNoon(day).toLocaleDateString('ro-RO', { weekday: 'short' }).replace('.', '') }
  })
}

/** Ultimele `count` săptămâni, câte șapte zile, ultima terminându-se azi. */
export function weekBuckets(today: string, count: number): Bucket[] {
  return Array.from({ length: count }, (_, index) => {
    const to = addDays(today, (index - count + 1) * WEEK_DAYS)
    return { key: to, from: addDays(to, 1 - WEEK_DAYS), to, label: formatDay(addDays(to, 1 - WEEK_DAYS), false) }
  })
}

/** Ultimele `count` luni calendaristice, cu cea curentă. */
export function monthBuckets(today: string, count: number): Bucket[] {
  const now = atNoon(today)
  return Array.from({ length: count }, (_, index) => {
    const first = new Date(now.getFullYear(), now.getMonth() - count + 1 + index, 1, 12)
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12)
    return { key: dayOf(first), from: dayOf(first), to: dayOf(last), label: first.toLocaleDateString('ro-RO', { month: 'short' }).replace('.', '') }
  })
}

export const inRange = (day: string, range: { from: string; to: string }): boolean => day >= range.from && day <= range.to

/* ── Scadențe ────────────────────────────────────────────────────────────── */

export type DueState = 'late' | 'today' | 'upcoming' | 'untracked'

export interface Due {
  rental: Rental
  /** Prima chirie neîncasată. */
  day: string
  /** Cât e de încasat la acea dată, în lei. */
  amount: number
  state: DueState
  /** Zile față de azi: negativ = întârziere. */
  inDays: number
}

/**
 * Următoarea chirie a unui contract în curs. Chiria e săptămânală și se plătește la începutul
 * fiecărei săptămâni de contract; plățile înregistrate acoperă săptămânile în ordine.
 *
 * Un contract fără nicio plată înregistrată nu e restant, e neurmărit: firma poate încasa în afara
 * platformei fără să noteze aici. Pentru el se arată doar următoarea scadență din calendar.
 */
export function dueOf(rental: Rental, income: Income[], today: string): Due | null {
  if (!isRunning(rental) || rental.weeklyRentBani <= 0) return null
  const start = dayOf(rental.startAtUtc)
  const end = dayOf(rental.endAtUtc)
  const weekly = rental.weeklyRentBani / 100
  const own = income.filter((entry) => entry.rental.id === rental.id)
  const weekDay = (week: number) => addDays(start, week * WEEK_DAYS)
  const make = (week: number, amount: number, state: DueState): Due | null => {
    const day = weekDay(week)
    return day >= end ? null : { rental, day, amount, state, inDays: daysBetween(today, day) }
  }

  if (own.length === 0) return make(Math.max(0, Math.ceil(daysBetween(start, today) / WEEK_DAYS)), weekly, 'untracked')

  const paid = total(own.filter((entry) => entry.kind === 'rent'))
  const covered = Math.floor((paid + 0.005) / weekly)
  const nextDay = weekDay(covered)
  if (nextDay > today) return make(covered, weekly, 'upcoming')
  // Toate săptămânile începute până azi, minus ce s-a plătit.
  const started = Math.floor(daysBetween(start, today < end ? today : addDays(end, -1)) / WEEK_DAYS) + 1
  const owed = Math.round((started * weekly - paid) * 100) / 100
  return owed <= 0 ? null : { rental, day: nextDay, amount: owed, state: nextDay === today ? 'today' : 'late', inDays: daysBetween(today, nextDay) }
}

/* ── Clienți ─────────────────────────────────────────────────────────────── */

export interface ClientRow {
  tenant: Tenant
  rentals: Rental[]
  running: number
  collected: number
}

/** Clienții, din chiriașii contului și din contracte: cel fără contract tot apare. */
export function clientsOf(tenants: Tenant[], rentals: Rental[], income: Income[]): ClientRow[] {
  const byId = new Map(tenants.map((tenant) => [tenant.id, tenant]))
  for (const rental of rentals) if (!byId.has(rental.tenant.id)) byId.set(rental.tenant.id, rental.tenant)
  return [...byId.values()]
    .map((tenant) => {
      const own = rentals.filter((rental) => rental.tenant.id === tenant.id)
      return {
        tenant,
        rentals: own,
        running: own.filter(isRunning).length,
        collected: total(income.filter((entry) => entry.kind === 'rent' && entry.rental.tenant.id === tenant.id)),
      }
    })
    .sort((a, b) => b.running - a.running || a.tenant.name.localeCompare(b.tenant.name, 'ro'))
}

/* ── Costuri ─────────────────────────────────────────────────────────────── */

/** Service-ul făcut. Intervențiile programate nu sunt încă un cost. */
export const doneMaintenance = (entries: MaintenanceEntry[], today: string): MaintenanceEntry[] => entries.filter((entry) => dayOf(entry.performedAtUtc) <= today)
