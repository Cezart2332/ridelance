import type { FiscalProfileAnswers, FiscalProfileStatus } from '../../../services/fiscalProfile.service'
import type { Tone } from '../../../components/dashboard/pfa-ui'

/** Un client din `/pfa-registrations`: contul, dosarul PFA (dacă există) și starea lui. */
export interface ClientSummary {
  id: string
  userId: string
  userEmail: string
  userName: string
  registrationType: string
  status: string
  accountStatus: string
  subscriptionStatus: string | null
  subscriptionPlan: string | null
  fullName: string | null
  phone: string | null
  contractDuration: number | null
  street: string | null
  number: string | null
  city: string | null
  county: string | null
  isOwner: boolean
  /** Completat de OCR din certificatul de înregistrare; adminul îl confirmă la aprobare. */
  cui: string | null
  documentCount: number
  /** Dosarul așteaptă o acțiune de admin (dosar PFA, secțiune sau pachet de semnături). */
  awaitingAdminAction: boolean
  /** Onboarding complet: toți pașii validați. Nu e același lucru cu dosarul PFA aprobat. */
  onboardingCompletedAtUtc: string | null
  /**
   * Fals pentru un client care n-a ajuns la pasul 2, unde se creează dosarul PFA. Atunci `id` e
   * id-ul contului, iar acțiunile care cer un dosar (aprobare, plan, discount) nu au sens.
   */
  hasRegistration: boolean
  createdAtUtc: string
  lastActivityAtUtc: string | null
  /** Contul a fost închis. Datele rămân. */
  deletedAtUtc: string | null
  fiscalProfileStatus: FiscalProfileStatus
  fiscalSituation?: FiscalProfileAnswers | null
}

type RequiredKey = 'id' | 'userId' | 'userEmail' | 'userName' | 'registrationType' | 'status' | 'documentCount' | 'createdAtUtc'
export type RawClientSummary = Pick<ClientSummary, RequiredKey> & {
  [K in Exclude<keyof ClientSummary, RequiredKey>]?: ClientSummary[K] | null
}

export function normalizeClient(item: RawClientSummary): ClientSummary {
  return {
    id: item.id,
    userId: item.userId,
    userEmail: item.userEmail,
    userName: item.userName,
    registrationType: item.registrationType,
    status: item.status,
    accountStatus: item.accountStatus ?? 'Nou',
    subscriptionStatus: item.subscriptionStatus ?? null,
    subscriptionPlan: item.subscriptionPlan ?? null,
    fullName: item.fullName ?? null,
    phone: item.phone ?? null,
    contractDuration: item.contractDuration ?? null,
    street: item.street ?? null,
    number: item.number ?? null,
    city: item.city ?? null,
    county: item.county ?? null,
    isOwner: Boolean(item.isOwner),
    cui: item.cui ?? null,
    documentCount: item.documentCount,
    awaitingAdminAction: Boolean(item.awaitingAdminAction),
    onboardingCompletedAtUtc: item.onboardingCompletedAtUtc ?? null,
    hasRegistration: item.hasRegistration !== false,
    createdAtUtc: item.createdAtUtc,
    lastActivityAtUtc: item.lastActivityAtUtc ?? null,
    deletedAtUtc: item.deletedAtUtc ?? null,
    fiscalProfileStatus: item.fiscalProfileStatus ?? 'NOT_STARTED',
    fiscalSituation: item.fiscalSituation ?? null,
  }
}

export const clientName = (c: Pick<ClientSummary, 'userName' | 'fullName' | 'userEmail'>) => c.userName || c.fullName || c.userEmail

/**
 * Unde stă un client în listă. O singură regulă pentru tot adminul: înainte erau două liste
 * (onboarding și înrolate) cu reguli diferite pentru același om.
 */
export type ClientStage = 'onboarding' | 'active' | 'inactive' | 'suspended' | 'closed'

export function isActiveSubscription(status: string | null): boolean {
  const value = status?.toLowerCase()
  return value === 'active' || value === 'activependingbilling'
}

export function stageOf(c: ClientSummary): ClientStage {
  if (c.deletedAtUtc) return 'closed'
  if (c.accountStatus === 'Suspendat') return 'suspended'
  if (c.onboardingCompletedAtUtc === null) return 'onboarding'
  return isActiveSubscription(c.subscriptionStatus) ? 'active' : 'inactive'
}

export const STAGE: Record<ClientStage, { label: string; tone: Tone }> = {
  onboarding: { label: 'Onboarding', tone: 'accent' },
  active: { label: 'Activ', tone: 'pos' },
  inactive: { label: 'Inactiv', tone: 'neutral' },
  suspended: { label: 'Suspendat', tone: 'neg' },
  closed: { label: 'Închis', tone: 'neg' },
}

/** Filtrele listei. „De verificat” e cel implicit: acolo e munca. */
export type ClientFilter = 'todo' | 'onboarding' | 'active' | 'inactive' | 'suspended' | 'closed' | 'all'

export function matchesFilter(c: ClientSummary, filter: ClientFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'todo') return c.awaitingAdminAction && !c.deletedAtUtc
  return stageOf(c) === filter
}

/** Caută după nume (din cont sau din dosar), email, telefon sau CUI. CUI-ul se compară pe cifre. */
export function matchesSearch(c: ClientSummary, search: string): boolean {
  const query = fold(search.trim())
  if (!query) return true
  const digits = query.replace(/\D/g, '')
  return (
    fold(c.userName).includes(query) ||
    fold(c.fullName ?? '').includes(query) ||
    c.userEmail.toLowerCase().includes(query) ||
    (digits.length >= 3 && ((c.cui ?? '').replace(/\D/g, '').includes(digits) || (c.phone ?? '').replace(/\D/g, '').includes(digits)))
  )
}

export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function planLabel(plan: string | null | undefined): string {
  // Stripe și înrolarea scriu planul diferit: „pfa-full”, „PfaFull”, „pfa_full”.
  switch (plan?.toLowerCase().replace(/[-_\s]/g, '')) {
    case 'pfaalone':
    case 'pfalone':
      return 'PFAlone'
    case 'pfafull':
      return 'PFA Full'
    default:
      return plan || '—'
  }
}

export function subscriptionLabel(status: string | null): { label: string; tone: Tone } {
  switch (status?.toLowerCase()) {
    case 'active':
    case 'activependingbilling':
      return { label: 'Activ', tone: 'pos' }
    case 'paidpendingaccess':
    case 'trial':
      return { label: 'Trial', tone: 'accent' }
    case 'pastdue':
      return { label: 'Plată eșuată', tone: 'neg' }
    case 'cancelled':
    case 'canceled':
      return { label: 'Anulat', tone: 'neutral' }
    case 'expired':
    case 'suspended':
      return { label: 'Suspendat', tone: 'neg' }
    case undefined:
    case '':
      return { label: 'Fără abonament', tone: 'neutral' }
    default:
      return { label: status ?? '—', tone: 'neutral' }
  }
}

export const FISCAL_PROFILE: Record<FiscalProfileStatus, { label: string; tone: Tone }> = {
  NOT_STARTED: { label: 'Necompletat', tone: 'warn' },
  DRAFT: { label: 'Ciornă', tone: 'warn' },
  COMPLETED: { label: 'Completat', tone: 'pos' },
}

export function relativeTime(utc: string | null | undefined): string {
  if (!utc) return '—'
  const diff = Date.now() - new Date(utc).getTime()
  const mins = Math.max(0, Math.floor(diff / 60000))
  if (mins < 1) return 'acum'
  if (mins < 60) return `acum ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `acum ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'ieri'
  if (days < 30) return `acum ${days} zile`
  return new Date(utc).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(utc: string | null | undefined): string {
  if (!utc) return '—'
  return new Date(utc).toLocaleString('ro-RO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function formatDay(utc: string | null | undefined): string {
  if (!utc) return '—'
  return new Date(utc).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatBani(bani: number | null | undefined): string {
  if (bani == null) return '—'
  return `${(bani / 100).toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} lei`
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/** Legătura către fișa unui client. */
export function clientHref(client: Pick<ClientSummary, 'userId'>, tab?: string) {
  return `/admin?tab=clienti&user=${encodeURIComponent(client.userId)}${tab && tab !== 'rezumat' ? `&section=${tab}` : ''}`
}
