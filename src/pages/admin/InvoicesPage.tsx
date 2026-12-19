import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LuEllipsis, LuExternalLink, LuFileText, LuReceipt } from 'react-icons/lu'

import {
  Badge,
  Button,
  Card,
  Dialog,
  Empty,
  Field,
  IconButton,
  Input,
  MenuItem,
  Note,
  Page,
  PageHeader,
  Popover,
  Search,
  Segmented,
  Skeleton,
  Status,
  Tabs,
  useMenu,
  type Tone,
} from '../../components/dashboard/pfa-ui'
import { getErrorMessage } from '../../utils/errorHandler'
import { downloadBlob, openBlob, useApi } from '../../shared/accounting/ui/useApi'
import {
  invoicingService,
  type InvoiceFileKind,
  type InvoiceSpvStatus,
  type InvoicingCheck,
  type IssuedInvoice,
} from '../../services/invoicing.service'

/**
 * Facturile RIDElance: le emitem noi, pe seria proprie, la fiecare plată, și pleacă singure în
 * SPV. Cele din Oblio sunt doar istoric și stau separat, la Arhivă.
 */

const SPV: Record<InvoiceSpvStatus, { label: string; tone: Tone } | null> = {
  None: null,
  NeedsData: { label: 'De trimis în SPV', tone: 'warn' },
  Pending: { label: 'De trimis în SPV', tone: 'warn' },
  Sending: { label: 'Se trimite', tone: 'accent' },
  Processing: { label: 'La ANAF, în verificare', tone: 'accent' },
  Accepted: { label: 'În SPV', tone: 'pos' },
  Rejected: { label: 'Respinsă de ANAF', tone: 'neg' },
  Uncertain: { label: 'De verificat în SPV', tone: 'neg' },
}

type Filter = 'all' | 'todo' | 'pending' | 'accepted' | 'archive'
type Action = 'send' | 'confirm'

const TODO: InvoiceSpvStatus[] = ['Rejected', 'Uncertain']
const UNSENT: InvoiceSpvStatus[] = ['NeedsData', 'Pending']

const own = (invoice: IssuedInvoice) => invoice.provider === 'Ridelance'
const isTodo = (invoice: IssuedInvoice) => invoice.status === 'Failed' || TODO.includes(invoice.spvStatus)

const lei = (bani: number) =>
  `${(bani / 100).toLocaleString('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lei`

/** Cât se mai poate storna; 0 la un storno sau la o factură stornată integral. */
const stornoLeft = (invoice: IssuedInvoice) => (invoice.kind === 'Invoice' ? Math.max(0, invoice.amountBani - invoice.stornoBani) : 0)

const day = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })

const numberOf = (invoice: IssuedInvoice) =>
  invoice.seriesName && invoice.number ? `${invoice.seriesName} ${invoice.number}` : '—'

export function InvoicesPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'setari' ? 'setari' : 'facturi'

  return (
    <Page>
      <PageHeader title="Facturi" />
      <Tabs
        label="Facturi"
        value={view}
        onChange={(value) =>
          setParams((current) => {
            const next = new URLSearchParams(current)
            if (value === 'setari') next.set('view', 'setari')
            else next.delete('view')
            return next
          }, { replace: true })
        }
        items={[
          { value: 'facturi', label: 'Facturi' },
          { value: 'setari', label: 'SPV și setări' },
        ]}
      />
      {view === 'setari' ? <InvoicingSettings /> : <InvoiceList />}
    </Page>
  )
}

function InvoiceList() {
  const invoices = useApi(() => invoicingService.list(), [])
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState<{ invoice: IssuedInvoice; action: Action } | null>(null)
  const [editing, setEditing] = useState<IssuedInvoice | null>(null)
  const [reversing, setReversing] = useState<IssuedInvoice | null>(null)

  const all = invoices.data ?? []
  const ours = all.filter(own)
  const archive = all.filter((invoice) => !own(invoice))
  const todo = ours.filter(isTodo).length

  const query = search.trim().toLocaleLowerCase('ro')
  const rows = (filter === 'archive' ? archive : ours)
    .filter((invoice) => {
      if (filter === 'todo') return isTodo(invoice)
      if (filter === 'pending') return UNSENT.includes(invoice.spvStatus)
      if (filter === 'accepted') return invoice.spvStatus === 'Accepted'
      return true
    })
    .filter((invoice) => `${numberOf(invoice)} ${invoice.clientName} ${invoice.clientCif ?? ''} ${invoice.clientEmail ?? ''}`.toLocaleLowerCase('ro').includes(query))

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut salva.'))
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
      action === 'send' ? invoicingService.send(invoice.id) : invoicingService.confirmInSpv(invoice.id),
    )
    // Și la eroare: starea din SPV s-a putut schimba (respinsă, de verificat).
    invoices.reload()
  }

  const filters: { value: Filter; label: ReactNode }[] = [
    { value: 'all', label: 'Toate' },
    { value: 'todo', label: todo > 0 ? `De rezolvat · ${todo}` : 'De rezolvat' },
    { value: 'pending', label: 'De trimis' },
    { value: 'accepted', label: 'În SPV' },
    ...(archive.length > 0 ? [{ value: 'archive' as const, label: 'Arhivă' }] : []),
  ]

  return (
    <>
      <div className="p-filters">
        <Search value={search} onChange={setSearch} placeholder="Caută client, CUI sau număr" />
        <Segmented label="Arată" value={filter} onChange={setFilter} options={filters} />
      </div>

      {(error || invoices.error) && (
        <Note tone="neg" actions={invoices.error ? <Button size="sm" onClick={invoices.reload}>Reîncearcă</Button> : undefined}>
          {error || invoices.error}
        </Note>
      )}

      <Card bare className="a-clients">
        {invoices.loading && !invoices.data ? (
          <div className="p-stack p-stack--sm" style={{ padding: 16 }}>
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} h={40} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Empty icon={LuReceipt} title={search ? 'Nicio factură nu corespunde căutării' : filter === 'todo' ? 'Nimic de rezolvat' : 'Nicio factură'} />
        ) : (
          <div className="p-table-wrap">
            <table className="p-table a-clients__table a-invoices">
              <thead>
                <tr>
                  <th>Factură</th>
                  <th>Client</th>
                  <th className="p-r">Sumă</th>
                  <th className="a-hide-md">{filter === 'archive' ? '' : 'SPV'}</th>
                  <th aria-label="Acțiuni" />
                </tr>
              </thead>
              <tbody>
                {rows.map((invoice) => (
                  <InvoiceRow key={invoice.id} invoice={invoice} busy={busy} onOpen={open} onAsk={(action) => setAsking({ invoice, action })} onAddress={() => setEditing(invoice)} onStorno={() => setReversing(invoice)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {asking && (
        <Dialog
          open
          onClose={() => setAsking(null)}
          width={420}
          title={`${asking.action === 'send' ? 'Trimiți în SPV' : 'Ai găsit în SPV'} ${numberOf(asking.invoice)}?`}
          footer={
            <>
              <Button onClick={() => setAsking(null)}>Renunță</Button>
              <Button variant="primary" onClick={() => void act()}>
                {asking.action === 'send' ? 'Trimite' : 'Marchează'}
              </Button>
            </>
          }
        >
          <p className="p-muted" style={{ margin: 0 }}>
            {asking.action === 'send'
              ? asking.invoice.spvStatus === 'Uncertain'
                ? 'Verifică întâi în SPV: dacă e deja acolo, ar ajunge de două ori.'
                : 'O factură ajunsă în SPV nu se mai poate retrage, doar storna.'
              : 'Factura se marchează ca aflată în SPV și nu se mai trimite.'}
          </p>
        </Dialog>
      )}

      {reversing && (
        <StornoDialog
          invoice={reversing}
          onClose={() => setReversing(null)}
          onSaved={() => {
            setReversing(null)
            invoices.reload()
          }}
        />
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
    </>
  )
}

function InvoiceRow({
  invoice,
  busy,
  onOpen,
  onAsk,
  onAddress,
  onStorno,
}: {
  invoice: IssuedInvoice
  busy: boolean
  onOpen: (invoice: IssuedInvoice, kind: InvoiceFileKind) => void
  onAsk: (action: Action) => void
  onAddress: () => void
  onStorno: () => void
}) {
  const menu = useMenu()
  const mine = own(invoice)
  const spv = SPV[invoice.spvStatus]
  const number = numberOf(invoice)
  const problem = invoice.spvError ?? invoice.errorMessage

  // Pasul care deblochează factura stă pe rând; restul, în meniu.
  const primary: { label: string; onClick: () => void } | null = !mine
    ? null
    : invoice.spvStatus === 'Uncertain'
      ? { label: 'E deja în SPV', onClick: () => onAsk('confirm') }
      : UNSENT.includes(invoice.spvStatus) || invoice.spvStatus === 'Rejected'
        ? { label: 'Trimite în SPV', onClick: () => onAsk('send') }
        : null

  const item = (action: () => void) => () => {
    menu.close()
    action()
  }

  return (
    <tr data-invoice={number}>
      <td>
        <div className="p-strong p-nowrap">{number}</div>
        <div className="p-xs p-subtle p-nowrap">{day(invoice.issueDate ?? invoice.createdAtUtc)}</div>
      </td>
      <td style={{ minWidth: 0 }}>
        <div className="p-row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span style={{ overflowWrap: 'anywhere' }}>{invoice.clientName}</span>
          {invoice.kind === 'Storno' && <Badge tone="neg">Storno</Badge>}
          {invoice.kind === 'Invoice' && invoice.stornoBani > 0 && <Badge tone="neg">{stornoLeft(invoice) > 0 ? `Stornată parțial · ${lei(invoice.stornoBani)}` : 'Stornată'}</Badge>}
          {invoice.isTest && <Badge tone="accent">Test</Badge>}
          {invoice.status === 'Failed' && <Badge tone="neg">Eșuată</Badge>}
        </div>
        <div className="p-xs p-subtle" style={{ overflowWrap: 'anywhere' }}>
          {invoice.clientCif ? `CUI ${invoice.clientCif} · ` : ''}
          {invoice.description}
        </div>
        {spv && (
          <div className="a-show-md" style={{ marginTop: 4 }}>
            <Status tone={spv.tone}>{spv.label}</Status>
          </div>
        )}
        {problem && (
          <div className="p-xs p-neg" style={{ marginTop: 4, overflowWrap: 'anywhere' }}>
            {problem}
          </div>
        )}
      </td>
      <td className="p-r p-num p-strong p-nowrap">{lei(invoice.amountBani)}</td>
      <td className="a-hide-md">{spv && <Status tone={spv.tone}>{spv.label}</Status>}</td>
      <td className="p-r">
        <div className="p-row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
          {primary && (
            <Button size="sm" variant="primary" disabled={busy} onClick={primary.onClick}>
              {primary.label}
            </Button>
          )}
          {mine ? (
            <>
              <IconButton icon={LuFileText} size="sm" label={`PDF ${number}`} disabled={busy} onClick={() => onOpen(invoice, 'pdf')} />
              <IconButton icon={LuEllipsis} size="sm" label={`Acțiuni pentru ${number}`} aria-expanded={menu.open} onClick={menu.toggle} />
              <Popover anchor={menu.anchor} onClose={menu.close} width={210} label={`Acțiuni pentru ${number}`}>
                <MenuItem onClick={item(() => onOpen(invoice, 'xml'))}>Descarcă XML</MenuItem>
                {invoice.spvStatus === 'Accepted' && invoice.spvUploadId && <MenuItem onClick={item(() => onOpen(invoice, 'archive'))}>Arhiva ANAF</MenuItem>}
                {(UNSENT.includes(invoice.spvStatus) || invoice.spvStatus === 'Rejected') && <MenuItem onClick={item(onAddress)}>Modifică adresa</MenuItem>}
                {invoice.spvStatus === 'Uncertain' && <MenuItem onClick={item(() => onAsk('send'))}>Trimite din nou în SPV</MenuItem>}
                {stornoLeft(invoice) > 0 && (
                  <MenuItem danger onClick={item(onStorno)}>
                    Stornează
                  </MenuItem>
                )}
              </Popover>
            </>
          ) : (
            invoice.link && <Button size="sm" variant="ghost" iconRight={LuExternalLink} href={invoice.link}>Deschide</Button>
          )}
        </div>
      </td>
    </tr>
  )
}

/** „1.234,5”, „1234.50” sau „50” → bani; `null` dacă nu e o sumă în lei cu cel mult doi bani. */
function toBani(value: string): number | null {
  const compact = value.trim().replace(/\s/g, '')
  const plain = compact.includes(',') ? compact.replace(/\./g, '').replace(',', '.') : compact
  return /^\d+(\.\d{1,2})?$/.test(plain) ? Math.round(Number(plain) * 100) : null
}

function StornoDialog({ invoice, onClose, onSaved }: { invoice: IssuedInvoice; onClose: () => void; onSaved: () => void }) {
  const left = stornoLeft(invoice)
  const [mode, setMode] = useState<'total' | 'partial'>('total')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const typed = toBani(amount)
  const bani = mode === 'total' ? left : typed
  const valid = bani !== null && bani > 0 && bani <= left

  const save = async () => {
    if (!valid) return
    setSaving(true)
    setError('')
    try {
      await invoicingService.storno(invoice.id, mode === 'total' ? null : bani)
      onSaved()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut storna factura.'))
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      width={440}
      title={`Stornezi ${numberOf(invoice)}?`}
      onSubmit={() => void save()}
      footer={
        <>
          <Button onClick={onClose}>Renunță</Button>
          <Button variant="danger" type="submit" loading={saving} disabled={!valid}>
            {valid ? `Stornează ${lei(bani)}` : 'Stornează'}
          </Button>
        </>
      }
    >
      <div className="p-stack">
        {error && <Note tone="neg">{error}</Note>}
        <Segmented
          label="Cât stornezi"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'total', label: invoice.stornoBani > 0 ? 'Tot ce a rămas' : 'Total' },
            { value: 'partial', label: 'Parțial' },
          ]}
        />
        {mode === 'partial' && (
          <Field label={`Suma în lei (cel mult ${lei(left)})`} htmlFor="inv-storno" error={amount.trim() && !valid ? `Scrie o sumă între 0,01 și ${lei(left)}.` : undefined}>
            <Input id="inv-storno" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
        )}
        <p className="p-muted" style={{ margin: 0 }}>
          Stornarea pleacă la ANAF după ce factura inițială e în SPV și nu se poate retrage. Banii nu se întorc singuri clientului.
        </p>
      </div>
    </Dialog>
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
    <Dialog
      open
      onClose={onClose}
      width={440}
      title={`Adresa pentru ${invoice.clientName}`}
      onSubmit={() => void save()}
      footer={
        <>
          <Button onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit" loading={saving}>
            Salvează
          </Button>
        </>
      }
    >
      <div className="p-stack">
        {error && <Note tone="neg">{error}</Note>}
        <Field label="Stradă și număr" htmlFor="inv-address">
          <Input id="inv-address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label="Localitate (în București, sectorul)" htmlFor="inv-city">
          <Input id="inv-city" value={city} onChange={(e) => setCity(e.target.value)} />
        </Field>
        <Field label="Județ" htmlFor="inv-county">
          <Input id="inv-county" value={county} onChange={(e) => setCounty(e.target.value)} />
        </Field>
      </div>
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

  if (status.loading && !status.data) {
    return (
      <Card>
        <div className="p-stack p-stack--sm">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} h={22} />
          ))}
        </div>
      </Card>
    )
  }

  if (!status.data) {
    return (
      <Note tone="neg" actions={<Button size="sm" onClick={status.reload}>Reîncearcă</Button>}>
        {status.error}
      </Note>
    )
  }

  const s = status.data
  return (
    <>
      {s.vatPayer && <Note tone="neg">ANAF arată firma ca plătitoare de TVA, iar facturile se fac fără TVA. Oprește trimiterea.</Note>}
      <Card title={s.companyName} meta={`CUI ${s.cui}`}>
        <div className="p-lines" data-testid="invoicing-status">
          <Row label="Facturare">{s.enabled ? `Pornită · seria ${s.series}` : <span className="p-neg">Oprită</span>}</Row>
          <Row label="Trimitere automată în SPV">{s.sendToSpv ? <span className="p-pos">Pornită</span> : 'Oprită'}</Row>
          <Row label="Acces SPV pe CUI-ul firmei">
            <span className={s.spvAccess ? 'p-pos' : 'p-neg'}>
              {s.spvAccess ? 'Da' : s.spvAccess === false ? `Nu: ${s.spvError}` : `Neverificat: ${s.spvError ?? 'ANAF nu răspunde'}`}
            </span>
          </Row>
        </div>
      </Card>
      <div className="p-row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <Button disabled={busy !== null} loading={busy === 'preview'} onClick={() => void run('preview')}>Vezi factura</Button>
        <Button disabled={busy !== null} loading={busy === 'xml'} onClick={() => void run('xml')}>Verifică XML-ul la ANAF</Button>
        <Button disabled={busy !== null} loading={busy === 'test'} onClick={() => void run('test')}>
          Trimite în mediul de test ANAF
        </Button>
      </div>
      {error && <Note tone="neg">{error}</Note>}
      {check && <CheckResult check={check} />}
    </>
  )
}

function CheckResult({ check }: { check: InvoicingCheck }) {
  if (check.xmlErrors.length > 0) {
    return (
      <Note tone="neg">
        {check.xmlErrors.map((message) => (
          <div key={message} style={{ overflowWrap: 'anywhere' }}>{message}</div>
        ))}
      </Note>
    )
  }

  if (check.testState === null) return <Note tone="pos">XML-ul e corect.</Note>
  if (check.testState === 'Accepted') return <Note tone="pos">Mediul de test ANAF a acceptat factura ({check.testUploadId}).</Note>
  if (check.testState === 'Processing') return <Note>ANAF a primit factura de test ({check.testUploadId}) și încă o verifică.</Note>
  return <Note tone="neg">Mediul de test ANAF a respins factura. {check.testError}</Note>
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="p-muted">{label}</span>
      <span className="p-strong" style={{ textAlign: 'right', overflowWrap: 'anywhere' }}>{children}</span>
    </div>
  )
}
