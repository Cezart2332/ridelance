import { api } from '../lib/axios'

export interface CashFile {
  id: string
  name: string
}

/** `IN_REVIEW`: îl verifică contabilul. `ZERO`: raport fără încasări, nimic de înregistrat. */
export type ZReportState = 'REGISTERED' | 'IN_REVIEW' | 'ZERO'

export interface ZReport {
  id: string
  date: string
  number: string
  cash: number
  file: CashFile | null
  state: ZReportState
  /** Doar rapoartele declarate de PFA, cât timp luna e deschisă la contabil. */
  canEdit: boolean
}

export interface CashMonth {
  period: string
  cash: number
  state: 'CONFIRMED' | 'TO_VERIFY'
  files: CashFile[]
}

export interface CashRegister {
  active: boolean
  /** Ziua curentă în România. */
  today: string
  reports: ZReport[]
  months: CashMonth[]
}

export interface ZReportInput {
  date: string
  number: string
  cash: number
  file: File | null
}

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

function zForm({ date, number, cash, file }: ZReportInput): FormData {
  const form = new FormData()
  form.append('date', date)
  form.append('number', number)
  form.append('cash', cash.toFixed(2))
  if (file) form.append('file', file)
  return form
}

/** „Casă de marcat”: fiecare apel întoarce starea întreagă. */
export const cashRegisterService = {
  async get(): Promise<CashRegister> {
    return (await api.get<CashRegister>('/pfa/cash-register')).data
  },

  async activate(): Promise<CashRegister> {
    return (await api.post<CashRegister>('/pfa/cash-register/activate')).data
  },

  async saveReport(id: string | null, input: ZReportInput): Promise<CashRegister> {
    return id
      ? (await api.put<CashRegister>(`/pfa/cash-register/z-reports/${id}`, zForm(input), MULTIPART)).data
      : (await api.post<CashRegister>('/pfa/cash-register/z-reports', zForm(input), MULTIPART)).data
  },

  async deleteReport(id: string): Promise<CashRegister> {
    return (await api.delete<CashRegister>(`/pfa/cash-register/z-reports/${id}`)).data
  },

  async closeMonth(period: string, cash: number, files: File[]): Promise<CashRegister> {
    const form = new FormData()
    form.append('cash', cash.toFixed(2))
    files.forEach((file) => form.append('files', file))
    return (await api.put<CashRegister>(`/pfa/cash-register/months/${period}`, form, MULTIPART)).data
  },
}
