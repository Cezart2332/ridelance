import { useState } from 'react'
import { Alert, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material'
import { PageHeader } from '../ui'
import { clientAnafService } from '../../../services/clientAnaf.service'
import { downloadBlob, openBlob, useApi } from '../../../shared/accounting/ui/useApi'
import { getErrorMessage } from '../../../utils/errorHandler'
import { EFacturaInvoiceList } from '../sections/accounting/EFacturaInvoiceList'

/**
 * Facturile curselor: Fonoa le emite din Uber și Bolt în numele PFA-ului și le trimite în SPV, iar
 * noi le aducem de acolo, prin API-ul ANAF. Aceeași formă ca în e-Factura, doar cu ele.
 */
export function RideInvoicesPage() {
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const efactura = useApi(clientAnafService.efactura, [])

  const query = search.trim().toLocaleLowerCase('ro')
  const invoices = (efactura.data?.messages ?? [])
    .filter((message) => message.isRideInvoice)
    .filter((message) =>
      `${message.invoiceNumber ?? ''} ${message.customerName ?? ''} ${message.details ?? ''}`.toLocaleLowerCase('ro').includes(query),
    )

  const file = async (id: string, kind: 'xml' | 'pdf') => {
    setBusy(true)
    setError('')
    try {
      const blob = await clientAnafService.invoiceFile(id, kind)
      if (kind === 'pdf') openBlob(blob)
      else downloadBlob(blob, `Factura_cursa_${id}.xml`)
    } catch (cause) {
      setError(getErrorMessage(cause, 'Documentul nu poate fi deschis.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={2.5} sx={{ width: '100%', maxWidth: 1280, mx: 'auto' }}>
      <PageHeader title="Facturi curse" />
      <TextField label="Caută factură sau pasager" size="small" value={search} onChange={(event) => setSearch(event.target.value)} />
      {(error || efactura.error) && (
        <Alert severity="error" action={efactura.error ? <Button onClick={efactura.reload}>Reîncearcă</Button> : undefined}>
          {error || efactura.error}
        </Alert>
      )}
      {efactura.loading ? (
        <Stack sx={{ alignItems: 'center', py: 4 }}>
          <CircularProgress size={24} />
        </Stack>
      ) : (
        !efactura.error && (
          <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }} data-testid="ride-invoices">
            <EFacturaInvoiceList invoices={invoices} busy={busy} onFile={(id, kind) => void file(id, kind)} />
            {!invoices.length && (
              <Typography color="text.secondary" sx={{ p: 3 }}>
                {search ? 'Niciun rezultat pentru căutarea aleasă.' : 'Nu există încă facturi pentru curse.'}
              </Typography>
            )}
          </Paper>
        )
      )}
    </Stack>
  )
}
