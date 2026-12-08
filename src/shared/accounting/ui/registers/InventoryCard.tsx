import { useState } from 'react'

import { Button } from '../../../../components/dashboard/pfa-ui'
import { accountingApi } from '../../api/accountingApi'
import type { InventoryCategory, InventoryCount, InventoryItem, InventoryReason } from '../../api/types'
import { INVENTORY_CATEGORIES, INVENTORY_REASONS } from '../../api/types'
import { EMPTY, formatAmount, formatDate, parseAmount } from '../../format'
import { INVENTORY_CATEGORY_LABEL, INVENTORY_ITEM_STATUS, INVENTORY_REASON_LABEL, INVENTORY_STATUS } from '../../statusLabels'
import { AccountingBadge, EmptyText, ErrorBlock, LoadingBlock, ReasonDialog, SelectField, TextInput } from '../components'
import { useAction } from '../notify'
import type { DossierTabProps } from '../pfa/PfaDossierView'
import { downloadBlob, useApi } from '../useApi'
import { exportName } from './exportName'
import { ExportButtons } from './registerParts'
import { DateField } from '../../../../components/common/DateField'

type ItemAction = 'ADJUST' | 'REMOVE' | 'NOTE'

/** Registre §5: inventarierea — pornire, revizuirea diferențelor, finalizarea și Registrul-inventar. */
export function InventoryCard({ summary, year, onChanged }: DossierTabProps & { year: number; onChanged: () => void }) {
  const { busy, run } = useAction()
  const counts = useApi(() => accountingApi.inventory.list(summary.id), [summary.id])
  const [starting, setStarting] = useState<{ date: string; reason: InventoryReason } | null>(null)
  const [editing, setEditing] = useState<{ item: InventoryItem; action: ItemAction; value: string } | null>(null)
  const [adding, setAdding] = useState<{ category: InventoryCategory; description: string; value: string } | null>(null)
  const [updated, setUpdated] = useState<InventoryCount | null>(null)

  const ofYear = (counts.data ?? []).filter((count) => count.date.startsWith(String(year)))
  const count = updated && updated.date.startsWith(String(year)) ? updated : ofYear[0] ?? null
  const editable = count !== null && count.status !== 'FINAL' && !summary.readOnly

  const apply = (next: InventoryCount) => {
    setUpdated(next)
    counts.reload()
    onChanged()
  }

  return (
    <section id="registers-inventory" className="ac-surface">
      <div className="ac-row ac-row--between ac-row--lg" style={{ padding: 20 }}>
        <div className="ac-row">
          <h2 className="ac-title">Registrul-inventar {year}</h2>
          {count && <AccountingBadge descriptor={INVENTORY_STATUS[count.status]} />}
        </div>
        <div className="ac-row">
          {!summary.readOnly && !count && (
            <Button size="sm" variant="primary" onClick={() => setStarting({ date: `${year}-12-31`, reason: 'YEAR_END' })}>
              Pornește inventarierea
            </Button>
          )}
          {editable && (
            <Button size="sm" onClick={() => setAdding({ category: 'INVENTORY_OBJECTS', description: '', value: '' })}>
              Adaugă element
            </Button>
          )}
          {count?.status === 'AWAITING_ADMIN_REVIEW' && !summary.readOnly && (
            <Button
              size="sm"
              variant="primary"
              disabled={busy !== null}
              onClick={() => run('finalize', async () => apply(await accountingApi.inventory.finalize(summary.id, count.id)), 'Registrul-inventar e final.')}
            >
              Finalizează
            </Button>
          )}
          <ExportButtons
            busy={busy !== null}
            onExport={(format) =>
              run('inventory', async () => {
                const blob = await accountingApi.registers.exportInventory(summary.id, year, format)
                downloadBlob(blob, exportName(`Registru_inventar_${summary.cui}_${year}`, blob, format))
              })
            }
          />
        </div>
      </div>

      {counts.error && <ErrorBlock message={counts.error} onRetry={counts.reload} />}
      {!counts.data && !counts.error && <LoadingBlock />}
      {counts.data && !count && (
        <div style={{ padding: '0 20px 20px' }}>
          <EmptyText>Nicio inventariere în {year}.</EmptyText>
        </div>
      )}
      {count && (
        <div className="ac-tablewrap ac-tablewrap--flat">
          <table className="p-table ac-table--dense" style={{ minWidth: 860 }}>
            <thead>
              <tr>
                <th>Element</th>
                <th className="p-r">Sistem</th>
                <th className="p-r">Confirmat</th>
                <th className="p-r">Diferență</th>
                <th>Stare</th>
                <th>Notă</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {INVENTORY_CATEGORIES.filter((category) => count.items.some((item) => item.category === category)).flatMap((category) => [
                <tr key={category} className="p-table__sub">
                  <td colSpan={7} style={{ fontWeight: 600 }}>
                    {INVENTORY_CATEGORY_LABEL[category]}
                  </td>
                </tr>,
                ...count.items
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <tr key={item.id}>
                      <td>{item.description}</td>
                      <td className="p-r ac-num">{formatAmount(item.systemValue)}</td>
                      <td className="p-r ac-num">{item.confirmedValue === null ? EMPTY : formatAmount(item.confirmedValue)}</td>
                      <td className={`p-r ac-num${item.difference ? ' ac-warn' : ''}`} style={item.difference ? { fontWeight: 600 } : undefined}>
                        {item.difference ? formatAmount(item.difference) : EMPTY}
                      </td>
                      <td>
                        <AccountingBadge descriptor={INVENTORY_ITEM_STATUS[item.status]} />
                      </td>
                      <td>{item.note ?? EMPTY}</td>
                      <td className="p-r ac-nowrap">
                        {editable && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => setEditing({ item, action: 'NOTE', value: '' })}>
                              Notă
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditing({ item, action: 'ADJUST', value: formatAmount(item.confirmedValue ?? item.systemValue) })}>
                              Corectează
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  )),
              ])}
              <tr className="p-table__total">
                <td>Total</td>
                <td colSpan={2} className="p-r ac-num">
                  {formatAmount(count.total)}
                </td>
                <td colSpan={4} style={{ fontWeight: 400 }}>
                  {count.finalizedAt && `Finalizat ${formatDate(count.finalizedAt)}${count.finalizedBy ? ` · ${count.finalizedBy.name}` : ''}`}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <ReasonDialog
        open={starting !== null}
        title="Pornește inventarierea"
        requireReason={false}
        showReason={false}
        canSubmit={Boolean(starting?.date)}
        onClose={() => setStarting(null)}
        onSubmit={async () => {
          if (!starting) return
          apply(await accountingApi.inventory.start(summary.id, starting.date, starting.reason))
        }}
      >
        {starting && (
          <>
            <DateField
              label="Data inventarului"
              value={starting.date}
              onChange={(value) => setStarting({ ...starting, date: value })}
            />
            <SelectField
              label="Motiv"
              value={starting.reason}
              onChange={(reason: InventoryReason) => setStarting({ ...starting, reason })}
              options={INVENTORY_REASONS.map((reason) => ({ value: reason, label: INVENTORY_REASON_LABEL[reason] }))}
            />
          </>
        )}
      </ReasonDialog>

      <ReasonDialog
        open={editing !== null}
        title={editing?.item.description ?? ''}
        reasonLabel="Notă"
        requireReason={editing?.action !== 'ADJUST'}
        canSubmit={editing?.action !== 'ADJUST' || parseAmount(editing.value) !== null}
        onClose={() => setEditing(null)}
        onSubmit={async (note) => {
          if (!editing || !count) return
          apply(
            await accountingApi.inventory.updateItem(summary.id, count.id, editing.item.id, {
              action: editing.action,
              value: editing.action === 'ADJUST' ? parseAmount(editing.value) : null,
              note: note || null,
            }),
          )
        }}
      >
        {editing?.action === 'ADJUST' && (
          <TextInput label="Valoarea reală (lei)" value={editing.value} onChange={(value) => setEditing({ ...editing, value })} />
        )}
      </ReasonDialog>

      <ReasonDialog
        open={adding !== null}
        title="Adaugă element"
        reasonLabel="Notă"
        canSubmit={Boolean(adding?.description.trim() && parseAmount(adding.value) !== null)}
        onClose={() => setAdding(null)}
        onSubmit={async (note) => {
          if (!adding || !count) return
          apply(
            await accountingApi.inventory.addItem(summary.id, count.id, {
              category: adding.category,
              description: adding.description.trim(),
              value: parseAmount(adding.value) ?? 0,
              note,
            }),
          )
        }}
      >
        {adding && (
          <>
            <SelectField
              label="Categorie"
              value={adding.category}
              onChange={(category: InventoryCategory) => setAdding({ ...adding, category })}
              options={INVENTORY_CATEGORIES.map((category) => ({ value: category, label: INVENTORY_CATEGORY_LABEL[category] }))}
            />
            <TextInput label="Denumire" value={adding.description} onChange={(description) => setAdding({ ...adding, description })} />
            <TextInput label="Valoare (lei)" value={adding.value} onChange={(value) => setAdding({ ...adding, value })} />
          </>
        )}
      </ReasonDialog>
    </section>
  )
}
