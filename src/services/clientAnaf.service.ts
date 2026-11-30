import { api } from '../lib/axios'
import type { EFacturaImport, PfaEFactura, PfaSpv } from '../shared/accounting/api/types'

export const clientAnafService = {
  async spv(): Promise<PfaSpv> { return (await api.get<PfaSpv>('/pfa/accounting/spv')).data },
  async efactura(): Promise<Pick<PfaEFactura, 'link' | 'messages'>> { return (await api.get<Pick<PfaEFactura, 'link' | 'messages'>>('/pfa/accounting/efactura')).data },
  async spvFile(id: string): Promise<Blob> { return (await api.get<Blob>(`/pfa/accounting/spv/${id}/file`, { responseType: 'blob' })).data },
  async invoiceFile(id: string, kind: 'xml' | 'pdf'): Promise<Blob> { return (await api.get<Blob>(`/pfa/accounting/efactura/${id}/${kind}`, { responseType: 'blob' })).data },
  async setRide(id: string, isRide: boolean): Promise<void> { await api.put(`/pfa/accounting/efactura/${id}/ride`, { isRide }) },
  async importInvoices(files: File[]): Promise<EFacturaImport> {
    const data = new FormData()
    files.forEach((file) => data.append('files', file))
    return (await api.post<EFacturaImport>('/pfa/accounting/efactura/import', data)).data
  },
}
