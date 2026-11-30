import { api } from '../lib/axios';

export interface OblioStatus {
  configured: boolean;
  cif: string | null;
  seriesName: string | null;
  connectionOk: boolean;
  companyName: string | null;
  availableSeries: string[];
  error: string | null;
}

export interface OblioTestInvoiceRequest {
  clientName?: string;
  amountLei: number;
  description?: string;
}

export interface OblioTestInvoiceResponse {
  seriesName: string;
  number: string;
  link: string;
}

export const oblioService = {
  async getStatus(): Promise<OblioStatus> {
    const res = await api.get<OblioStatus>('/admin/oblio/status');
    return res.data;
  },

  async createTestInvoice(data: OblioTestInvoiceRequest): Promise<OblioTestInvoiceResponse> {
    const res = await api.post<OblioTestInvoiceResponse>('/admin/oblio/test-invoice', data);
    return res.data;
  },
};
