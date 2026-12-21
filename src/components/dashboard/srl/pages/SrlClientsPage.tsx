import { useState } from 'react'
import { LuMail, LuPhone, LuUsers } from 'react-icons/lu'

import type { TenantType } from '../../../../services/rentals.service'
import { OwnerAvatar } from '../../../common/OwnerAvatar'
import { Badge, Button, Card, Empty, Money, Page, PageHeader, Search, Segmented, Sheet } from '../../pfa-ui'
import { clientsOf, dueOf, formatDay, type ClientRow } from '../data/fleet'
import { useFleet } from '../data/useFleet'
import { DataTable, Lines, OpenCell, OpenRow, PageError, PageLoading } from '../parts'
import { RentalBadge, RentalSheet } from '../RentalSheet'

const TITLE = 'Clienți'
const TYPE_LABEL: Record<TenantType, string> = { Individual: 'Persoană fizică', Pfa: 'PFA', Srl: 'SRL' }
type Filter = 'all' | TenantType

/** Clienții flotei, strânși din contracte: cine închiriază, ce are acum și cât s-a încasat. */
export function SrlClientsPage() {
  const { data, error, reload, today } = useFleet()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [clientId, setClientId] = useState<string | null>(null)
  const [rentalId, setRentalId] = useState<string | null>(null)

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const clients = clientsOf(data.tenants, data.rentals, data.income)
  const needle = search.trim().toLowerCase()
  const visible = clients.filter(
    ({ tenant }) => (filter === 'all' || tenant.type === filter) && (!needle || `${tenant.name} ${tenant.cui ?? ''} ${tenant.email ?? ''} ${tenant.phone ?? ''}`.toLowerCase().includes(needle)),
  )
  const client = clients.find((entry) => entry.tenant.id === clientId) ?? null
  const rental = data.rentals.find((entry) => entry.id === rentalId) ?? null

  return (
    <Page>
      <PageHeader title={TITLE} />
      <Card flush bare>
        <div className="p-tablebar p-tablebar--pad">
          <Segmented<Filter>
            label="Tip client"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Toți' },
              { value: 'Srl', label: 'SRL' },
              { value: 'Pfa', label: 'PFA' },
              { value: 'Individual', label: 'Persoane fizice' },
            ]}
          />
          <Search value={search} onChange={setSearch} placeholder="Nume, CUI sau telefon" />
        </div>
        <DataTable
          isEmpty={visible.length === 0}
          empty={<Empty icon={LuUsers} title={clients.length === 0 ? 'Clienții apar odată cu primul contract' : 'Niciun client găsit'} />}
          columns={[{ label: 'Client' }, { label: 'CUI', desktop: true }, { label: 'Contact', desktop: true }, { label: 'Contracte', desktop: true }, { label: 'Chirii încasate', right: true }]}
        >
          {visible.map((row) => (
            <OpenRow key={row.tenant.id} onOpen={() => setClientId(row.tenant.id)}>
              <OpenCell
                onOpen={() => setClientId(row.tenant.id)}
                title={
                  <span className="p-row" style={{ gap: 10 }}>
                    <OwnerAvatar name={row.tenant.name} size={32} />
                    <span>
                      {row.tenant.name}
                      <span className="p-xs p-subtle p-openrow__sub">{TYPE_LABEL[row.tenant.type]}</span>
                    </span>
                  </span>
                }
              />
              <td className="p-hide-sm p-num p-muted">{row.tenant.cui ?? '—'}</td>
              <td className="p-hide-sm p-muted">{row.tenant.phone ?? row.tenant.email ?? '—'}</td>
              <td className="p-hide-sm">{row.running > 0 ? <Badge tone="pos">{row.running === 1 ? '1 activ' : `${row.running} active`}</Badge> : <Badge>{row.rentals.length === 1 ? '1 încheiat' : `${row.rentals.length} încheiate`}</Badge>}</td>
              <td className="p-r"><Money value={row.collected} decimals={0} /></td>
            </OpenRow>
          ))}
        </DataTable>
      </Card>

      <ClientSheet client={rental ? null : client} onClose={() => setClientId(null)} onRental={setRentalId} />
      <RentalSheet
        rental={rental}
        due={rental ? dueOf(rental, data.income, today) : null}
        onClose={() => {
          setRentalId(null)
          reload()
        }}
      />
    </Page>
  )
}

function ClientSheet({ client, onClose, onRental }: { client: ClientRow | null; onClose: () => void; onRental: (id: string) => void }) {
  const tenant = client?.tenant
  return (
    <Sheet open={client !== null} onClose={onClose} title={tenant?.name} width={480}>
      {client && tenant && (
        <div className="p-stack" style={{ padding: 20, gap: 20 }}>
          {(tenant.phone || tenant.email) && (
            <div className="p-row p-row--wrap">
              {tenant.phone && <a className="p-btn p-btn--secondary" href={`tel:${tenant.phone.replace(/\s/g, '')}`}><LuPhone aria-hidden />Sună</a>}
              {tenant.email && <a className="p-btn p-btn--secondary" href={`mailto:${tenant.email}`}><LuMail aria-hidden />Scrie</a>}
            </div>
          )}
          <Lines
            rows={[
              ['Tip', TYPE_LABEL[tenant.type]],
              tenant.cui ? ['CUI', tenant.cui] : null,
              tenant.regCom ? ['Reg. Com.', tenant.regCom] : null,
              tenant.phone ? ['Telefon', tenant.phone] : null,
              tenant.email ? ['E-mail', tenant.email] : null,
              tenant.address ? ['Adresă', tenant.address] : null,
              ['Chirii încasate', <Money key="collected" value={client.collected} />],
            ]}
          />
          {client.rentals.length > 0 && (
            <Card title="Contracte" bare>
              <ul className="p-list">
                {client.rentals.map((rental) => (
                  <li key={rental.id}>
                    <span className="p-item__main">
                      <span className="p-item__title" style={{ display: 'block' }}>{rental.carLabel}</span>
                      <span className="p-item__sub" style={{ display: 'block' }}>{formatDay(rental.startAtUtc, false)} – {formatDay(rental.endAtUtc)}</span>
                    </span>
                    <RentalBadge status={rental.status} />
                    <Button size="sm" onClick={() => onRental(rental.id)}>Deschide</Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </Sheet>
  )
}
