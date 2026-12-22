import { api } from '../lib/axios'

export type RewardKind = 'FIRST_MONTHS' | 'RETENTION'
export type RewardClientType = 'PFA' | 'SRL'
/** STOPPED: abonamentul s-a oprit înainte de prag. */
export type RewardState = 'PAID' | 'EARNED' | 'ESTIMATED' | 'STOPPED'

export interface RewardBonus {
  kind: RewardKind
  state: RewardState
  /** Ca fracție: 0,05 = 5%. */
  rate: number
  collectedBani: number
  amountBani: number
  reachedOn: string | null
}

export interface RewardClient {
  userId: string
  name: string
  type: RewardClientType
  registeredOn: string
  paidMonths: number
  active: boolean
  first: RewardBonus
  retention: RewardBonus
}

export interface RewardLine {
  userId: string
  clientName: string
  clientType: RewardClientType
  kind: RewardKind
  reachedOn: string
  rate: number
  collectedBani: number
  amountBani: number
}

export interface RewardDueQuarter {
  year: number
  quarter: number
  endsOn: string
  /** Trimestrul s-a încheiat. */
  canPay: boolean
  amountBani: number
  lines: RewardLine[]
}

export interface RewardPayout {
  year: number
  quarter: number
  paidOn: string
  amountBani: number
  lines: RewardLine[]
}

export interface DeveloperRewards {
  /** Data înțelegerii; null cât nu e stabilită. */
  startDate: string | null
  lastRegistrationDay: string
  earnedBani: number
  paidBani: number
  dueBani: number
  estimatedBani: number
  registeredWithoutPayment: number
  rules: { kind: RewardKind; clientType: RewardClientType | null; rate: number; months: number; clients: number; earnedBani: number; estimatedBani: number }[]
  due: RewardDueQuarter[]
  estimates: { year: number; quarter: number; amountBani: number; bonuses: number }[]
  clients: RewardClient[]
  payouts: RewardPayout[]
}

export const developerRewardsService = {
  async get(): Promise<DeveloperRewards> {
    return (await api.get<DeveloperRewards>('/admin/developer-rewards')).data
  },

  async setStartDate(startDate: string): Promise<DeveloperRewards> {
    return (await api.put<DeveloperRewards>('/admin/developer-rewards/start-date', { startDate })).data
  },

  /** Suma e cea văzută pe ecran: serverul refuză dacă s-a schimbat între timp. */
  async pay(quarter: Pick<RewardDueQuarter, 'year' | 'quarter' | 'amountBani'>, paidOn: string): Promise<DeveloperRewards> {
    const url = `/admin/developer-rewards/quarters/${quarter.year}/${quarter.quarter}/pay`
    return (await api.post<DeveloperRewards>(url, { paidOn, amountBani: quarter.amountBani })).data
  },
}
