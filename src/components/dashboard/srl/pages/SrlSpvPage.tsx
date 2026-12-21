import { useState } from 'react'
import { LuReceipt, LuRefreshCw } from 'react-icons/lu'

import { Badge, Button, Card, Empty, Money, Page, PageHeader, Segmented, useToast } from '../../pfa-ui'
import { dayOf, formatDay } from '../data/fleet'
import { IS_SAMPLE } from '../data/sampleMode'
import { invoiceTotal, newId, updateWorkspace, useWorkspace, type ReceivedInvoice } from '../data/workspace'
import { InvoiceSheet, SpvBadge } from '../InvoiceSheet'
import { SrlTabs } from '../PageTabs'
import { DataTable, OpenCell, OpenRow, SoonPage } from '../parts'
import { useCompanyProfile } from '../useCompanyProfile'

const TITLE = 'Facturi și SPV'

type SpvTab = 'sent' | 'received'

export function SrlSpvPage() {
  return IS_SAMPLE ? <SpvPage /> : <SoonPage title={TITLE} icon={LuReceipt} tabs={<SrlTabs group="invoices" />} />
}

function SpvPage() {
  const { invoices, received, spvConnected } = useWorkspace()
  const { data: company } = useCompanyProfile()
  const [today] = useState(() => dayOf(new Date()))
  const [tab, setTab] = useState<SpvTab>('sent')
  const [openId, setOpenId] = useState<string | null>(null)
  const toast = useToast()
  const sent = invoices.filter((invoice) => invoice.spv !== 'none')

  /** Răspunsul SPV-ului, în exemplu: ce era în prelucrare se acceptă. */
  const sync = () => {
    updateWorkspace((current) => ({ invoices: current.invoices.map((invoice) => (invoice.spv === 'processing' ? { ...invoice, spv: 'accepted' } : invoice)) }))
    toast('Mesajele din exemplu au fost citite.', 'success')
  }
  const take = (entry: ReceivedInvoice) => {
    updateWorkspace((current) => ({
      received: current.received.map((item) => (item.id === entry.id ? { ...item, taken: true } : item)),
      expenses: [{ id: newId(), day: entry.day, supplier: entry.supplier, reference: entry.number, kind: 'Reparații', carId: null, amount: entry.amount, method: 'Neachitată' }, ...current.expenses],
    }))
    toast('Factura e în cheltuieli.', 'success')
  }

  return (
    <Page>
      <PageHeader
        title={TITLE}
        actions={
          <>
            <Badge tone={spvConnected ? 'pos' : 'neutral'}>{spvConnected ? 'SPV conectat' : 'SPV neconectat'}</Badge>
            <Button icon={LuRefreshCw} onClick={sync}>Sincronizează</Button>
          </>
        }
      />
      <SrlTabs group="invoices" />
      <Card flush bare>
        <div className="p-tablebar p-tablebar--pad">
          <Segmented<SpvTab>
            label="Direcție"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'sent', label: `Trimise · ${sent.length}` },
              { value: 'received', label: `Primite · ${received.length}` },
            ]}
          />
        </div>
        {tab === 'sent' ? (
          <DataTable
            isEmpty={sent.length === 0}
            empty={<Empty icon={LuReceipt} title="Nicio factură trimisă" />}
            columns={[{ label: 'Factură' }, { label: 'Beneficiar', desktop: true }, { label: 'Data', desktop: true }, { label: 'Răspuns' }, { label: 'Total', right: true }]}
          >
            {sent.map((invoice) => (
              <OpenRow key={invoice.id} onOpen={() => setOpenId(invoice.id)}>
                <OpenCell onOpen={() => setOpenId(invoice.id)} title={invoice.number} sub={<span className="p-show-sm">{invoice.client}</span>} />
                <td className="p-hide-sm">{invoice.client}</td>
                <td className="p-hide-sm p-muted p-nowrap">{formatDay(invoice.day)}</td>
                <td>
                  <SpvBadge state={invoice.spv} />
                  {invoice.spvMessage && <div className="p-xs p-neg p-hide-sm" style={{ marginTop: 3 }}>{invoice.spvMessage}</div>}
                </td>
                <td className="p-r"><Money value={invoiceTotal(invoice.lines)} /></td>
              </OpenRow>
            ))}
          </DataTable>
        ) : (
          <DataTable
            isEmpty={received.length === 0}
            empty={<Empty icon={LuReceipt} title="Nicio factură primită" />}
            columns={[{ label: 'Furnizor' }, { label: 'Data', desktop: true }, { label: 'Total', right: true }, { label: '', right: true }]}
          >
            {received.map((entry) => (
              <tr key={entry.id}>
                <td>
                  <span className="p-strong">{entry.supplier}</span>
                  <div className="p-xs p-subtle">{entry.number}</div>
                </td>
                <td className="p-hide-sm p-muted p-nowrap">{formatDay(entry.day)}</td>
                <td className="p-r"><Money value={entry.amount} /></td>
                <td className="p-r">{entry.taken ? <Badge tone="pos">În cheltuieli</Badge> : <Button size="sm" onClick={() => take(entry)}>Preia</Button>}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>
      <InvoiceSheet invoice={invoices.find((invoice) => invoice.id === openId) ?? null} company={company} today={today} onClose={() => setOpenId(null)} />
    </Page>
  )
}
