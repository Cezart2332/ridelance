import { useState, type ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded'
import { usePageTabs } from '../../../admin'
import { PANEL_COMPAT_TOKENS as TOKENS, fade } from '../../../panel/tokens'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { downloadBlob, openBlob, useApi } from '../../../../shared/accounting/ui/useApi'
import {
  invoicingService,
  type InvoiceFileKind,
  type InvoiceSpvStatus,
  type InvoicingCheck,
  type IssuedInvoice,
} from '../../../../services/invoicing.service'
import { OblioConnectionPanels } from './OblioConnectionPanels'

const GREEN = 'var(--rl-green-text)'
const RED = 'var(--rl-red-text)'
const YELLOW = 'var(--rl-yellow-text)'
const BLUE = 'var(--rl-blue-text)'

const SPV: Record<InvoiceSpvStatus, { label: string; color: string } | null> = {
  None: null,
  NeedsData: { label: 'Lipsește adresa', color: YELLOW },
  Pending: { label: 'De trimis în SPV', color: YELLOW },
  Sending: { label: 'Se trimite', color: BLUE },
  Processing: { label: 'La ANAF, în verificare', color: BLUE },
  Accepted: { label: 'În SPV', color: GREEN },
  Rejected: { label: 'Respinsă de ANAF', color: RED },
  Uncertain: { label: 'De verificat în SPV', color: RED },
}

const FILTERS = [
  { value: 'all', label: 'Toate' },
  { value: 'todo', label: 'De rezolvat' },
  { value: 'pending', label: 'De trimis în SPV' },
  { value: 'accepted', label: 'În SPV' },
] as const

type Filter = (typeof FILTERS)[number]['value']

const TODO: InvoiceSpvStatus[] = ['NeedsData', 'Rejected', 'Uncertain']

const cardSx = {
  borderRadius: `${TOKENS.radius.xl}px`,
  border: `1px solid ${TOKENS.border}`,
  boxShadow: TOKENS.shadow.sm,
}

const lei = (bani: number) =>
  `${(bani / 100).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`

const day = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })

const numberOf = (invoice: IssuedInvoice) =>
  invoice.seriesName && invoice.number ? `${invoice.seriesName} ${invoice.number}` : '—'

function Tag({ label, color }: { label: string; color: string }) {
  return (
    <Chip
      label={label}
      size="small"
      sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: fade(color, 0.1), color, border: `1px solid ${fade(color, 0.25)}` }}
    />
  )
}

/** Facturile RIDElance: emise la plățile Stripe și trimise în SPV-ul firmei. Cele vechi sunt din Oblio. */
export function InvoicingAdminView() {
  const [view, tabs] = usePageTabs({
    paramName: 'view',
    tabs: [
      { value: 'facturi', label: 'Facturi' },
      { value: 'setari', label: 'SPV și setări' },
      { value: 'conexiune', label: 'Oblio' },
    ],
  })

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', p: { xs: 2, md: 3 } }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 1 }}>
        <ReceiptLongRoundedIcon sx={{ color: TOKENS.primaryStrong }} />
        <Typography variant="h1">Facturi RIDElance</Typography>
      </Stack>
      <Box sx={{ mb: 3 }}>{tabs}</Box>
      {view === 'setari' ? <InvoicingSettings /> : view === 'conexiune' ? <OblioConnectionPanels /> : <InvoiceList />}
    </Box>
  )
}

function InvoiceList() {
  const invoices = useApi(() => invoicingService.list(), [])
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<{ invoice: IssuedInvoice; action: 'send' | 'storno' | 'confirm' } | null>(null)
  const [editing, setEditing] = useState<IssuedInvoice | null>(null)

  const query = search.trim().toLocaleLowerCase('ro')
  const rows = (invoices.data ?? [])
    .filter((i) => {
      if (filter === 'todo') return i.status === 'Failed' || TODO.includes(i.spvStatus)
      if (filter === 'pending') return i.spvStatus === 'Pending'
      if (filter === 'accepted') return i.spvStatus === 'Accepted'
      return true
    })
    .filter((i) => `${numberOf(i)} ${i.clientName} ${i.clientCif ?? ''} ${i.clientEmail ?? ''}`.toLocaleLowerCase('ro').includes(query))

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await work()
      return true
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut salva.'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const open = (invoice: IssuedInvoice, kind: InvoiceFileKind) =>
    void run(async () => {
      const blob = await invoicingService.file(invoice.id, kind)
      if (kind === 'pdf') openBlob(blob)
      else downloadBlob(blob, `Factura_${invoice.seriesName}_${invoice.number}${kind === 'xml' ? '.xml' : '_ANAF.zip'}`)
    })

  const act = async () => {
    if (!asking) return
    const { invoice, action } = asking
    setAsking(null)
    await run(() =>
      action === 'send'
        ? invoicingService.send(invoice.id)
        : action === 'storno'
          ? invoicingService.storno(invoice.id)
          : invoicingService.confirmInSpv(invoice.id),
    )
    // Și la eroare: starea din SPV s-a putut schimba (respinsă, de verificat).
    invoices.reload()
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField label="Caută client, CUI sau număr" size="small" fullWidth value={search} onChange={(e) => setSearch(e.target.value)} />
        <TextField select label="Arată" size="small" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} sx={{ minWidth: 190 }}>
          {FILTERS.map((f) => (
            <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>
          ))}
        </TextField>
      </Stack>
      {(error || invoices.error) && (
        <Alert severity="error" action={invoices.error ? <Button onClick={invoices.reload}>Reîncearcă</Button> : undefined}>
          {error || invoices.error}
        </Alert>
      )}
      <Paper elevation={0} sx={{ ...cardSx, overflow: 'hidden' }} data-testid="issued-invoices">
        {invoices.loading ? (
          <Stack sx={{ alignItems: 'center', py: 5 }}><CircularProgress size={26} /></Stack>
        ) : rows.length === 0 ? (
          <Typography sx={{ p: 3, color: TOKENS.textMuted }}>Nicio factură.</Typography>
        ) : (
          rows.map((invoice) => {
            const spv = SPV[invoice.spvStatus]
            const own = invoice.provider === 'Ridelance'
            const canSend = own && ['Pending', 'Rejected', 'Uncertain'].includes(invoice.spvStatus)
            const canAddress = own && ['NeedsData', 'Rejected'].includes(invoice.spvStatus)
            return (
              <Box key={invoice.id} data-invoice={numberOf(invoice)} sx={{ px: { xs: 2, md: 3 }, py: 2, borderBottom: `1px solid ${TOKENS.border}`, '&:last-child': { borderBottom: 0 } }}>
                <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                      <Typography sx={{ fontWeight: 700 }}>{numberOf(invoice)}</Typography>
                      {invoice.kind === 'Storno' && <Tag label="Storno" color={RED} />}
                      {invoice.hasStorno && <Tag label="Stornată" color={RED} />}
                      {invoice.isTest && <Tag label="Test" color={BLUE} />}
                      {invoice.status === 'Failed' && <Tag label="Eșuată" color={RED} />}
                      {spv && <Tag label={spv.label} color={spv.color} />}
                      {!own && <Tag label="Oblio" color={BLUE} />}
                    </Stack>
                    <Typography sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
                      {invoice.clientName}
                      {invoice.clientCif ? ` · ${invoice.clientCif}` : ''}
                    </Typography>
                    <Typography variant="body2" sx={{ color: TOKENS.textMuted, overflowWrap: 'anywhere' }}>
                      {day(invoice.issueDate ?? invoice.createdAtUtc)} · {invoice.description}
                    </Typography>
                    {(invoice.spvError || invoice.errorMessage) && (
                      <Typography variant="body2" sx={{ color: RED, mt: 0.5, overflowWrap: 'anywhere' }}>
                        {invoice.spvError ?? invoice.errorMessage}
                      </Typography>
                    )}
                  </Box>
                  <Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{lei(invoice.amountBani)}</Typography>
                </Stack>
                <Stack direction="row" sx={{ mt: 1, flexWrap: 'wrap', gap: 0.5, ml: -1 }}>
                  {own && <Button size="small" disabled={busy} onClick={() => open(invoice, 'pdf')}>PDF</Button>}
                  {own && invoice.spvStatus !== 'NeedsData' && <Button size="small" disabled={busy} onClick={() => open(invoice, 'xml')}>XML</Button>}
                  {own && invoice.spvStatus === 'Accepted' && invoice.spvUploadId && <Button size="small" disabled={busy} onClick={() => open(invoice, 'archive')}>Arhiva ANAF</Button>}
                  {!own && invoice.link && <Button size="small" component={Link} href={invoice.link} target="_blank" rel="noopener noreferrer">Deschide în Oblio</Button>}
                  {canAddress && <Button size="small" variant="outlined" disabled={busy} onClick={() => setEditing(invoice)}>Completează adresa</Button>}
                  {canSend && <Button size="small" variant="outlined" disabled={busy} onClick={() => setAsking({ invoice, action: 'send' })}>Trimite în SPV</Button>}
                  {invoice.spvStatus === 'Uncertain' && <Button size="small" disabled={busy} onClick={() => setAsking({ invoice, action: 'confirm' })}>E deja în SPV</Button>}
                  {own && invoice.kind === 'Invoice' && !invoice.hasStorno && <Button size="small" color="error" disabled={busy} onClick={() => setAsking({ invoice, action: 'storno' })}>Stornează</Button>}
                </Stack>
              </Box>
            )
          })
        )}
      </Paper>

      {asking && (
        <Dialog open onClose={() => setAsking(null)} maxWidth="xs" fullWidth>
          <DialogTitle>
            {asking.action === 'send' ? 'Trimiți în SPV' : asking.action === 'storno' ? 'Stornezi' : 'Ai găsit în SPV'} {numberOf(asking.invoice)}?
          </DialogTitle>
          <DialogContent>
            <Typography>
              {asking.action === 'send'
                ? asking.invoice.spvStatus === 'Uncertain'
                  ? 'Verifică întâi în SPV: dacă e deja acolo, ar ajunge de două ori.'
                  : 'O factură ajunsă în SPV nu se mai poate retrage, doar storna.'
                : asking.action === 'storno'
                  ? `Se emite o factură nouă, de ${lei(-asking.invoice.amountBani)}. Banii nu se întorc singuri clientului.`
                  : 'Factura se marchează ca aflată în SPV și nu se mai trimite.'}
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAsking(null)}>Renunță</Button>
            <Button variant="contained" color={asking.action === 'storno' ? 'error' : 'primary'} onClick={() => void act()}>
              {asking.action === 'send' ? 'Trimite' : asking.action === 'storno' ? 'Stornează' : 'Marchează'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {editing && (
        <AddressDialog
          invoice={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            invoices.reload()
          }}
        />
      )}
    </Stack>
  )
}

function AddressDialog({ invoice, onClose, onSaved }: { invoice: IssuedInvoice; onClose: () => void; onSaved: () => void }) {
  const [address, setAddress] = useState(invoice.clientAddress ?? '')
  const [city, setCity] = useState(invoice.clientCity ?? '')
  const [county, setCounty] = useState(invoice.clientCounty ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await invoicingService.setAddress(invoice.id, { address, city, county })
      onSaved()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut salva adresa.'))
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Adresa pentru {invoice.clientName}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Stradă și număr" value={address} onChange={(e) => setAddress(e.target.value)} />
          <TextField label="Localitate (în București, sectorul)" value={city} onChange={(e) => setCity(e.target.value)} />
          <TextField label="Județ" value={county} onChange={(e) => setCounty(e.target.value)} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Renunță</Button>
        <Button variant="contained" disabled={saving} onClick={() => void save()}>Salvează</Button>
      </DialogActions>
    </Dialog>
  )
}

function InvoicingSettings() {
  const status = useApi(() => invoicingService.status(), [])
  const [busy, setBusy] = useState<'preview' | 'xml' | 'test' | null>(null)
  const [error, setError] = useState('')
  const [check, setCheck] = useState<InvoicingCheck | null>(null)

  const run = async (kind: 'preview' | 'xml' | 'test') => {
    setBusy(kind)
    setError('')
    setCheck(null)
    try {
      if (kind === 'preview') openBlob(await invoicingService.preview())
      else setCheck(await invoicingService.check(kind === 'test'))
    } catch (cause) {
      setError(getErrorMessage(cause, 'Verificarea nu a mers.'))
    } finally {
      setBusy(null)
    }
  }

  if (status.loading) {
    return <Stack sx={{ alignItems: 'center', py: 5 }}><CircularProgress size={26} /></Stack>
  }

  if (!status.data) {
    return <Alert severity="error" action={<Button onClick={status.reload}>Reîncearcă</Button>}>{status.error}</Alert>
  }

  const s = status.data
  return (
    <Stack spacing={2}>
      {s.vatPayer && <Alert severity="error">ANAF arată firma ca plătitoare de TVA, iar facturile se fac fără TVA. Oprește trimiterea.</Alert>}
      <Paper elevation={0} sx={{ ...cardSx, px: 3, py: 1 }} data-testid="invoicing-status">
        <Row label="Firma">{s.companyName} · {s.cui}</Row>
        <Row label="Facturare proprie">{s.enabled ? `Pornită · seria ${s.series}` : 'Oprită, facturile pleacă prin Oblio'}</Row>
        <Row label="Trimitere automată în SPV">{s.sendToSpv ? 'Pornită' : 'Oprită'}</Row>
        <Row label="Acces SPV pe CUI-ul firmei">
          <Box component="span" sx={{ color: s.spvAccess ? GREEN : RED }}>
            {s.spvAccess ? 'Da' : s.spvAccess === false ? `Nu: ${s.spvError}` : `Neverificat: ${s.spvError ?? 'ANAF nu răspunde'}`}
          </Box>
        </Row>
      </Paper>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button variant="outlined" disabled={busy !== null} onClick={() => void run('preview')}>Vezi factura</Button>
        <Button variant="outlined" disabled={busy !== null} onClick={() => void run('xml')}>Verifică XML-ul la ANAF</Button>
        <Button variant="outlined" disabled={busy !== null} onClick={() => void run('test')}>
          {busy === 'test' ? 'Se trimite la test…' : 'Trimite în mediul de test ANAF'}
        </Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {check && <CheckResult check={check} />}
    </Stack>
  )
}

function CheckResult({ check }: { check: InvoicingCheck }) {
  if (check.xmlErrors.length > 0) {
    return (
      <Alert severity="error">
        {check.xmlErrors.map((message) => (
          <Typography key={message} variant="body2" sx={{ overflowWrap: 'anywhere' }}>{message}</Typography>
        ))}
      </Alert>
    )
  }

  if (check.testState === null) return <Alert severity="success">XML-ul e corect.</Alert>
  if (check.testState === 'Accepted') return <Alert severity="success">Mediul de test ANAF a acceptat factura ({check.testUploadId}).</Alert>
  if (check.testState === 'Processing') return <Alert severity="info">ANAF a primit factura de test ({check.testUploadId}) și încă o verifică.</Alert>
  return <Alert severity="error">Mediul de test ANAF a respins factura. {check.testError}</Alert>
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: { xs: 0.25, sm: 2 }, py: 1.25, borderBottom: `1px solid ${TOKENS.border}`, '&:last-child': { borderBottom: 0 } }}>
      <Typography variant="body2" sx={{ color: TOKENS.textMuted }}>{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, textAlign: { sm: 'right' }, overflowWrap: 'anywhere' }}>{children}</Typography>
    </Stack>
  )
}
