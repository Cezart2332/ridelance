import { useState, type ChangeEvent } from 'react'
import { Alert, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material'
import { PageHeader } from '../ui'
import { clientAnafService } from '../../../services/clientAnaf.service'
import { downloadBlob, openBlob, useApi } from '../../../shared/accounting/ui/useApi'
import { getErrorMessage } from '../../../utils/errorHandler'
import { importSummary } from '../../../shared/accounting/importSummary'
import { EFacturaInvoiceList } from '../sections/accounting/EFacturaInvoiceList'

/**
 * Facturile curselor: Fonoa (înainte, Oblio) le emite din Uber și Bolt în numele PFA-ului și le trimite
 * în SPV, iar noi le aducem de acolo, prin API-ul ANAF. ANAF ține lista 60 de zile; cele mai vechi se
 * încarcă din XML-urile păstrate. Aceeași formă ca în e-Factura, doar cu ele.
 */
export function RideInvoicesPage() {
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [imported, setImported] = useState('')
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

  const ride = async (id: string, isRide: boolean) => {
    setBusy(true)
    setError('')
    try {
      await clientAnafService.setRide(id, isRide)
      efactura.reload()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Factura nu a putut fi mutată.'))
    } finally {
      setBusy(false)
    }
  }

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    setImported('')
    try {
      setImported(importSummary(await clientAnafService.importInvoices(files)))
      efactura.reload()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Facturile nu au putut fi încărcate.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={2.5} sx={{ width: '100%', maxWidth: 1280, mx: 'auto' }}>
      <PageHeader
        title="Facturi curse"
        actions={
          <Button component="label" variant="outlined" disabled={busy}>
            Încarcă facturi vechi
            <input hidden type="file" multiple accept=".xml,.zip" onChange={(event) => void upload(event)} data-testid="ride-upload" />
          </Button>
        }
      />
      {imported && <Alert severity="info" onClose={() => setImported('')}>{imported}</Alert>}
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
            <EFacturaInvoiceList invoices={invoices} busy={busy} onFile={(id, kind) => void file(id, kind)} onRide={(id, isRide) => void ride(id, isRide)} />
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
