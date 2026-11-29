import { Alert, Button, Chip, Stack, Typography } from '@mui/material'
import type { EFacturaMessage } from '../../../../shared/accounting/api/types'
import { formatDateTime, formatMoney } from '../../../../shared/accounting/format'

const INVOICE_KIND = { RECEIVED: 'Primită', SENT: 'Trimisă', ERROR: 'Eroare', BUYER_MESSAGE: 'Mesaj cumpărător', OTHER: 'Alt mesaj' }
const PAYMENT = { UNPAID: 'Neplătită', PARTIALLY_PAID: 'Plătită parțial', PAID: 'Plătită' }

/**
 * Facturile din e-Factura, ca listă: furnizor → client, data, totalul și fișierele. Aceeași formă în
 * „e-Factura” și în „Facturi curse”.
 *
 * Starea plății apare doar la facturile primite (o plătește PFA-ul, din bancă). Cele emise de PFA,
 * ca facturile curselor, sunt plătite de pasager în aplicație: „Neplătită” acolo era fals.
 */
export function EFacturaInvoiceList({
  invoices,
  busy,
  onFile,
}: {
  invoices: EFacturaMessage[]
  busy: boolean
  onFile: (id: string, kind: 'xml' | 'pdf') => void
}) {
  return (
    <>
      {invoices.map((message) => (
        <Stack key={message.id} spacing={1} sx={{ p: 2.5, borderBottom: 1, borderColor: 'divider' }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 700 }}>{message.invoiceNumber ?? 'Mesaj e-Factura'}</Typography>
            <Chip size="small" variant="outlined" label={INVOICE_KIND[message.kind]} />
          </Stack>
          <Typography variant="body2">
            {message.supplierName ?? message.supplierCif ?? 'Furnizor neprecizat'} → {message.customerName ?? message.customerCif ?? 'Client neprecizat'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {formatDateTime(message.createdAtUtc)}
            {message.totalAmount != null ? ` · ${formatMoney(message.totalAmount, message.currency ?? 'RON')}` : ''}
            {message.kind === 'RECEIVED' && message.paymentStatus ? ` · ${PAYMENT[message.paymentStatus]}` : ''}
          </Typography>
          {message.details && <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{message.details}</Typography>}
          {message.downloadError && <Alert severity="warning">{message.downloadError}</Alert>}
          {message.downloaded && (
            <Stack direction="row" spacing={1}>
              <Button disabled={busy} onClick={() => onFile(message.id, 'pdf')}>Vezi PDF</Button>
              <Button disabled={busy} onClick={() => onFile(message.id, 'xml')}>Descarcă XML</Button>
            </Stack>
          )}
        </Stack>
      ))}
    </>
  )
}
