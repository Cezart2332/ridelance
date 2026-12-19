import { api } from '../lib/axios'

export type InvoiceSpvStatus =
  | 'None'
  | 'NeedsData'
  | 'Pending'
  | 'Sending'
  | 'Processing'
  | 'Accepted'
  | 'Rejected'
  | 'Uncertain'

/** O factură RIDElance: emisă de noi sau, cele vechi, în Oblio. */
export interface IssuedInvoice {
  id: string
  clientName: string
  clientCif: string | null
  clientEmail: string | null
  clientAddress: string | null
  clientCity: string | null
  clientCounty: string | null
  description: string
  amountBani: number
  currency: string
  seriesName: string | null
  number: string | null
  link: string | null
  status: 'Issued' | 'Failed'
  errorMessage: string | null
  isTest: boolean
  sentToSpv: boolean
  createdAtUtc: string
  provider: 'Oblio' | 'Ridelance'
  kind: 'Invoice' | 'Storno'
  stornoOfInvoiceId: string | null
  hasStorno: boolean
  /** Cât s-a stornat din factură, cu plus. */
  stornoBani: number
  issueDate: string | null
  spvStatus: InvoiceSpvStatus
  spvError: string | null
  spvUploadId: string | null
  emailedAtUtc: string | null
}

export interface InvoicingStatus {
  enabled: boolean
  series: string | null
  sendToSpv: boolean
  startDate: string | null
  companyName: string
  cui: string
  /** `null` = nu s-a putut verifica. */
  spvAccess: boolean | null
  spvError: string | null
  vatPayer: boolean | null
}

/** Proba: erorile din XML și, dacă s-a cerut, răspunsul mediului de test ANAF. */
export interface InvoicingCheck {
  xmlErrors: string[]
  testState: 'Accepted' | 'Rejected' | 'Processing' | null
  testUploadId: string | null
  testError: string | null
}

export type InvoiceFileKind = 'pdf' | 'xml' | 'archive'

export const invoicingService = {
  async list(limit = 200): Promise<IssuedInvoice[]> {
    return (await api.get<IssuedInvoice[]>('/admin/oblio/invoices', { params: { limit } })).data
  },
  async status(): Promise<InvoicingStatus> {
    return (await api.get<InvoicingStatus>('/admin/invoicing/status')).data
  },
  async preview(): Promise<Blob> {
    return (await api.get<Blob>('/admin/invoicing/preview', { responseType: 'blob' })).data
  },
  async check(uploadToTest: boolean): Promise<InvoicingCheck> {
    return (await api.post<InvoicingCheck>('/admin/invoicing/check', { uploadToTest })).data
  },
  async file(id: string, kind: InvoiceFileKind): Promise<Blob> {
    return (await api.get<Blob>(`/admin/invoicing/invoices/${id}/${kind}`, { responseType: 'blob' })).data
  },
  async send(id: string): Promise<void> {
    await api.post(`/admin/invoicing/invoices/${id}/send`)
  },
  async confirmInSpv(id: string): Promise<void> {
    await api.post(`/admin/invoicing/invoices/${id}/confirm`)
  },
  async setAddress(id: string, address: { address: string; city: string; county: string }): Promise<void> {
    await api.put(`/admin/invoicing/invoices/${id}/address`, address)
  },
  /** `amountBani` gol = tot ce a rămas. Stornarea pleacă singură în SPV. */
  async storno(id: string, amountBani: number | null): Promise<void> {
    await api.post(`/admin/invoicing/invoices/${id}/storno`, { amountBani })
  },
}
