import { useState } from 'react'
import { LuPlus, LuReceipt } from 'react-icons/lu'

import { useQuickActionIntent } from '../../layout/useQuickActionIntent'
import { Button, Card, Empty, Money, Page, PageHeader, Search, Segmented, Stat, Stats } from '../../pfa-ui'
import { clientsOf, formatDay } from '../data/fleet'
import { IS_SAMPLE } from '../data/sampleMode'
import { useFleet } from '../data/useFleet'
import { invoiceTotal, useWorkspace, type Invoice } from '../data/workspace'
import { InvoiceForm } from '../InvoiceForm'
import { InvoiceSheet, PaidBadge, SpvBadge } from '../InvoiceSheet'
import { SrlTabs } from '../PageTabs'
import { DataTable, OpenCell, OpenRow, PageError, PageLoading, SoonPage } from '../parts'
import { useCompanyProfile } from '../useCompanyProfile'

const TITLE = 'Facturi și SPV'

const sum = (invoices: Invoice[]) => invoices.reduce((acc, invoice) => acc + invoiceTotal(invoice.lines), 0)

type Filter = 'all' | 'unpaid' | 'draft'

export function SrlInvoicesPage() {
  return IS_SAMPLE ? <InvoicesPage /> : <SoonPage title={TITLE} icon={LuReceipt} tabs={<SrlTabs group="invoices" />} />
}

function InvoicesPage() {
  const { data, error, reload, today } = useFleet()
  const { invoices } = useWorkspace()
  const { data: company } = useCompanyProfile()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Invoice | 'new' | null>(null)
  const { intent, clearIntent } = useQuickActionIntent()

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const issued = invoices.filter((invoice) => invoice.state === 'issued')
  const needle = search.trim().toLowerCase()
  const inFilter = (invoice: Invoice) => filter === 'all' || (filter === 'draft' ? invoice.state === 'draft' : invoice.state === 'issued' && !invoice.paid)
  const visible = invoices.filter((invoice) => inFilter(invoice) && (!needle || `${invoice.number ?? 'ciornă'} ${invoice.client}`.toLowerCase().includes(needle)))
  const form = editing ?? (intent === 'factura' ? 'new' : null)
  const closeForm = () => {
    setEditing(null)
    clearIntent()
  }

  return (
    <Page>
      <PageHeader title={TITLE} actions={<Button variant="primary" icon={LuPlus} onClick={() => setEditing('new')}>Factură nouă</Button>} />
      <SrlTabs group="invoices" />
      <Stats cols={4}>
        <Stat label="Total emis" value={<Money value={sum(issued)} decimals={0} unit={null} />} unit="lei" />
        <Stat label="De încasat" value={<Money value={sum(issued.filter((invoice) => !invoice.paid))} decimals={0} unit={null} />} unit="lei" />
        <Stat label="Ciorne" value={invoices.length - issued.length} />
        <Stat label="Acceptate în SPV" value={issued.filter((invoice) => invoice.spv === 'accepted').length} />
      </Stats>
      <Card flush bare>
        <div className="p-tablebar p-tablebar--pad">
          <Segmented<Filter>
            label="Stare"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Toate' },
              { value: 'unpaid', label: 'Neachitate' },
              { value: 'draft', label: 'Ciorne' },
            ]}
          />
          <Search value={search} onChange={setSearch} placeholder="Număr sau client" />
        </div>
        <DataTable
          isEmpty={visible.length === 0}
          empty={<Empty icon={LuReceipt} title="Nicio factură aici" />}
          columns={[
            { label: 'Factură' },
            { label: 'Beneficiar', desktop: true },
            { label: 'Scadență', desktop: true },
            { label: 'Plată', desktop: true },
            { label: 'SPV', desktop: true },
            { label: 'Total', right: true },
          ]}
        >
          {visible.map((invoice) => (
            <OpenRow key={invoice.id} onOpen={() => setOpenId(invoice.id)}>
              <OpenCell
                onOpen={() => setOpenId(invoice.id)}
                title={invoice.number ?? 'Ciornă'}
                sub={<><span className="p-hide-sm">{formatDay(invoice.day)}</span><span className="p-show-sm">{invoice.client}</span></>}
              />
              <td className="p-hide-sm">{invoice.client}</td>
              <td className="p-hide-sm p-muted p-nowrap">{formatDay(invoice.dueDay)}</td>
              <td className="p-hide-sm"><PaidBadge invoice={invoice} today={today} /></td>
              <td className="p-hide-sm">{invoice.state === 'draft' ? <span className="p-subtle">—</span> : <SpvBadge state={invoice.spv} />}</td>
              <td className="p-r"><Money value={invoiceTotal(invoice.lines)} /></td>
            </OpenRow>
          ))}
        </DataTable>
      </Card>

      <InvoiceSheet
        invoice={form ? null : (invoices.find((invoice) => invoice.id === openId) ?? null)}
        company={company}
        today={today}
        onEdit={setEditing}
        onClose={() => setOpenId(null)}
      />
      {form && (
        <InvoiceForm
          invoice={form === 'new' ? null : form}
          clients={clientsOf(data.tenants, data.rentals, data.income)}
          today={today}
          onClose={closeForm}
          onSaved={(id) => {
            closeForm()
            setOpenId(id)
          }}
        />
      )}
    </Page>
  )
}
