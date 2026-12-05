import { useCallback, useEffect, useState } from 'react'
import { LuArchive, LuCheck, LuDownload, LuPackage, LuPlus, LuSend } from 'react-icons/lu'

import { clientRegistersService } from '../../../../services/clientRegisters.service'
import type { AccountingYear, Asset, InventoryCategory, InventoryCount, InventoryItem, InventoryItemStatus } from '../../../../shared/accounting/api/types'
import { INVENTORY_CATEGORIES } from '../../../../shared/accounting/api/types'
import { ASSET_KIND_LABEL, INVENTORY_CATEGORY_LABEL } from '../../../../shared/accounting/statusLabels'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Card, Dialog, Empty, Field, Input, Loading, Money, Note, Page, PageHeader, Select, Status, Tabs, Textarea, type Tone } from '../../pfa-ui'
import { CurrentRegisters } from './CurrentRegisters'

type Section = 'rjip' | 'ref' | 'assets' | 'inventory' | 'year'

const SECTIONS: ReadonlyArray<{ value: Section; label: string }> = [
  { value: 'rjip', label: 'Încasări și plăți' },
  { value: 'ref', label: 'Evidență fiscală' },
  { value: 'assets', label: 'Active și fișe MF' },
  { value: 'inventory', label: 'Inventar' },
  { value: 'year', label: 'Arhivă anuală' },
]

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' })

const ITEM_STATE: Record<InventoryItemStatus, { label: string; tone: Tone }> = {
  PREFILLED: { label: 'De confirmat', tone: 'warn' },
  CONFIRMED: { label: 'Confirmat', tone: 'pos' },
  ADJUSTED: { label: 'Corectat', tone: 'pos' },
  REMOVED: { label: 'Scos din folosință', tone: 'neutral' },
  ADDED_MANUALLY: { label: 'Adăugat', tone: 'pos' },
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

const parse = (text: string) => {
  const value = Number(text.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(value) && value >= 0 ? value : null
}

type Editing = { item: InventoryItem; mode: 'adjust' | 'remove'; value: string; note: string }
type Adding = { category: InventoryCategory; description: string; value: string; note: string }

/**
 * PFAlone → Registre (spec registre §5, §8): RJIP și REF ale anului, activele cu fișele MF,
 * inventarul de confirmat și pachetele anilor închiși.
 */
export function RegistersPage() {
  const [section, setSection] = useState<Section>('rjip')
  const [year, setYear] = useState(new Date().getFullYear())
  const [inventory, setInventory] = useState<InventoryCount | null>(null)
  const [assets, setAssets] = useState<Asset[]>([])
  const [years, setYears] = useState<AccountingYear[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [adding, setAdding] = useState<Adding | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(
    () =>
      Promise.all([clientRegistersService.inventory(), clientRegistersService.assets(), clientRegistersService.years()])
        .then(([count, owned, closed]) => {
          setInventory(count)
          setAssets(owned ?? [])
          setYears(closed ?? [])
          setError(null)
        })
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false)),
    [],
  )

  useEffect(() => {
    void load()
  }, [load])

  const act = async (work: () => Promise<InventoryCount | void>) => {
    setBusy(true)
    try {
      const next = await work()
      if (next) setInventory(next)
      setError(null)
      return true
    } catch (err) {
      setError(getErrorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const toConfirm = inventory?.status === 'AWAITING_PFA_CONFIRMATION' ? inventory : null
  const open = toConfirm?.items.filter((item) => item.status === 'PREFILLED').length ?? 0
  const thisYear = new Date().getFullYear()
  const yearPicker = (
    <Select aria-label="An contabil" value={year} onChange={(event) => setYear(Number(event.target.value))} style={{ height: 30, width: 'auto', fontSize: 13 }}>
      {Array.from({ length: thisYear - 1999 }, (_, index) => thisYear - index).map((value) => (
        <option key={value} value={value}>
          {value}
        </option>
      ))}
    </Select>
  )

  return (
    <Page>
      <PageHeader title="Registre" />
      <Tabs
        label="Tip de registru"
        value={section}
        onChange={setSection}
        items={SECTIONS.map((item) => ({ ...item, count: item.value === 'inventory' ? open : undefined, warn: true }))}
      />

      {error && <Note tone="neg">{error}</Note>}

      {(section === 'rjip' || section === 'ref') && <CurrentRegisters key={`${section}-${year}`} kind={section} year={year} yearPicker={yearPicker} />}

      {section !== 'rjip' && section !== 'ref' && loading && <Loading />}

      {section === 'inventory' && toConfirm && (
        <Card
          flush
          bare
          title={`Inventar la ${dayLabel(toConfirm.date)}`}
          meta={`${toConfirm.items.length} elemente identificate${open ? ` · ${open} de confirmat` : ''}`}
          aside={
            <div className="p-row" style={{ gap: 8 }}>
              <Button size="sm" icon={LuPlus} onClick={() => setAdding({ category: 'INVENTORY_OBJECTS', description: '', value: '', note: '' })}>
                Adaugă
              </Button>
              <Button size="sm" variant="primary" icon={LuSend} disabled={busy || open > 0} onClick={() => void act(() => clientRegistersService.submit(toConfirm.id))}>
                Trimite contabilului
              </Button>
            </div>
          }
        >
          {INVENTORY_CATEGORIES.filter((category) => toConfirm.items.some((item) => item.category === category)).map((category) => (
            <div key={category}>
              <div className="p-group-label">{INVENTORY_CATEGORY_LABEL[category]}</div>
              <ul className="p-list">
                {toConfirm.items
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <li key={item.id} className="p-item--wrap">
                      <div className="p-item__main">
                        <div className="p-item__title">{item.description}</div>
                      </div>
                      <div className="p-item__end" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <Money value={item.confirmedValue ?? item.systemValue} />
                        <Status tone={ITEM_STATE[item.status].tone}>{ITEM_STATE[item.status].label}</Status>
                        {item.status === 'PREFILLED' && (
                          <Button size="sm" icon={LuCheck} disabled={busy} onClick={() => void act(() => clientRegistersService.updateItem(toConfirm.id, item.id, { action: 'CONFIRM' }))}>
                            Confirm
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing({ item, mode: 'adjust', value: String(item.confirmedValue ?? item.systemValue), note: item.note ?? '' })}>
                          {item.category === 'CASH' ? 'Altă sumă' : 'Altă valoare'}
                        </Button>
                        {(item.category === 'FIXED_ASSETS' || item.category === 'INVENTORY_OBJECTS') && item.status !== 'REMOVED' && (
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing({ item, mode: 'remove', value: '', note: '' })}>
                            Scos din folosință
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </Card>
      )}

      {section === 'inventory' && inventory && !toConfirm && (
        <Card
          flush
          bare
          title={`Inventar la ${dayLabel(inventory.date)}`}
          aside={
            <div className="p-row" style={{ gap: 10 }}>
              <Money value={inventory.total} className="p-strong" />
              <Status tone={inventory.status === 'FINAL' ? 'pos' : 'neutral'}>{inventory.status === 'FINAL' ? 'Final' : 'La contabil'}</Status>
              {inventory.status === 'FINAL' && (
                <Button size="sm" icon={LuDownload} disabled={busy} onClick={() => void act(async () => download(await clientRegistersService.exportRegister('inventory', Number(inventory.date.slice(0, 4))), 'Registru_inventar.pdf'))}>
                  Registrul
                </Button>
              )}
            </div>
          }
        >
          <ul className="p-list">
            {inventory.items.map((item) => (
              <li key={item.id}>
                <div className="p-item__main">
                  <div className="p-item__title">{item.description}</div>
                  <div className="p-item__sub">
                    {INVENTORY_CATEGORY_LABEL[item.category]} · {ITEM_STATE[item.status].label}
                  </div>
                </div>
                <Money value={item.confirmedValue ?? item.systemValue} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {section === 'assets' && assets.length > 0 && (
        <Card flush bare title="Active">
          <div className="p-table-wrap">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Nr.</th>
                  <th>Denumire</th>
                  <th>Tip</th>
                  <th className="p-r">Valoare rămasă</th>
                  <th aria-label="Fișa MF" />
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.id}>
                    <td className="p-mono p-muted">{asset.inventoryNumber}</td>
                    <td className="p-strong">{asset.name}</td>
                    <td className="p-muted">{ASSET_KIND_LABEL[asset.kind]}</td>
                    <td className="p-r" title={`La ${dayLabel(asset.asOf)}`}>
                      <Money value={asset.remaining} />
                    </td>
                    <td className="p-r">
                      {asset.kind === 'FIXED_ASSET' && (
                        <Button size="sm" variant="ghost" icon={LuDownload} disabled={busy} onClick={() => void act(async () => download(await clientRegistersService.assetSheet(asset.id), `Fisa_MF_${asset.inventoryNumber}.pdf`))}>
                          Fișa MF
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {section === 'year' && years.length > 0 && (
        <Card flush bare title="Ani închiși">
          <ul className="p-list">
            {years.map((item) => (
              <li key={item.year}>
                <span className="p-item__icon">
                  <LuArchive aria-hidden />
                </span>
                <div className="p-item__main">
                  <div className="p-item__title">Registrele {item.year}</div>
                </div>
                {item.hasPackage && (
                  <Button size="sm" icon={LuDownload} disabled={busy} onClick={() => void act(async () => download(await clientRegistersService.yearPackage(item.year), `Registre_${item.year}.zip`))}>
                    Descarcă
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!loading && ((section === 'inventory' && !inventory) || (section === 'assets' && !assets.length) || (section === 'year' && !years.length)) && (
        <Card>
          <Empty
            icon={section === 'year' ? LuArchive : LuPackage}
            title={section === 'inventory' ? 'Nicio inventariere pornită' : section === 'assets' ? 'Niciun activ înregistrat' : 'Niciun an arhivat'}
          />
        </Card>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        width={420}
        title={editing?.item.description ?? ''}
        onSubmit={async () => {
          if (!toConfirm || !editing) return
          const ok = await act(() =>
            clientRegistersService.updateItem(toConfirm.id, editing.item.id, {
              action: editing.mode === 'adjust' ? 'ADJUST' : 'REMOVE',
              value: editing.mode === 'adjust' ? parse(editing.value) : null,
              note: editing.note.trim() || null,
            }),
          )
          if (ok) setEditing(null)
        }}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Renunță
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !editing || (editing.mode === 'adjust' ? parse(editing.value) === null : !editing.note.trim())}>
              Salvează
            </Button>
          </>
        }
      >
        {editing && (
          <div className="p-stack">
            {editing.mode === 'adjust' && (
              <Field label="Valoarea reală (lei)">
                <Input inputMode="decimal" value={editing.value} onChange={(event) => setEditing({ ...editing, value: event.target.value })} />
              </Field>
            )}
            <Field label="De ce?">
              <Textarea rows={2} value={editing.note} onChange={(event) => setEditing({ ...editing, note: event.target.value })} />
            </Field>
          </div>
        )}
      </Dialog>

      <Dialog
        open={adding !== null}
        onClose={() => setAdding(null)}
        width={420}
        title="Adaugă un element"
        onSubmit={async () => {
          if (!toConfirm || !adding) return
          const ok = await act(() =>
            clientRegistersService.addItem(toConfirm.id, {
              category: adding.category,
              description: adding.description.trim(),
              value: parse(adding.value) ?? 0,
              note: adding.note.trim() || null,
            }),
          )
          if (ok) setAdding(null)
        }}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdding(null)}>
              Renunță
            </Button>
            <Button type="submit" variant="primary" disabled={busy || !adding?.description.trim() || parse(adding?.value ?? '') === null}>
              Adaugă
            </Button>
          </>
        }
      >
        {adding && (
          <div className="p-stack">
            <Field label="Ce este">
              <Select value={adding.category} onChange={(event) => setAdding({ ...adding, category: event.target.value as InventoryCategory })}>
                {INVENTORY_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {INVENTORY_CATEGORY_LABEL[category]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Denumire">
              <Input value={adding.description} onChange={(event) => setAdding({ ...adding, description: event.target.value })} />
            </Field>
            <div className="p-fields">
              <Field label="Valoare (lei)">
                <Input inputMode="decimal" value={adding.value} onChange={(event) => setAdding({ ...adding, value: event.target.value })} />
              </Field>
              <Field label="De ce?">
                <Input value={adding.note} onChange={(event) => setAdding({ ...adding, note: event.target.value })} />
              </Field>
            </div>
          </div>
        )}
      </Dialog>
    </Page>
  )
}
