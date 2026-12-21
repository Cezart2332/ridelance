import { useState } from 'react'
import { LuArrowDownLeft, LuArrowUpRight, LuShieldCheck } from 'react-icons/lu'

import { srlCarPath } from '../../../config/srlNavigation'
import type { PaymentMethod } from '../../../services/payments.service'
import { Badge, Button, Money, Sheet, cx } from '../pfa-ui'
import { METHOD_LABEL, formatDay } from './data/fleet'
import { movementLabel, type Movement } from './data/movements'
import { DataTable, Lines, OpenCell, OpenRow } from './parts'

function MethodBadge({ method }: { method: PaymentMethod }) {
  return <Badge tone={method === 'Card' ? 'accent' : 'neutral'}>{METHOD_LABEL[method]}</Badge>
}

function MovementIcon({ movement }: { movement: Movement }) {
  const withdrawal = movement.type === 'withdrawal'
  const Icon = withdrawal ? LuArrowUpRight : movement.income.kind === 'deposit' ? LuShieldCheck : LuArrowDownLeft
  return (
    <span className={cx('p-moveicon', !withdrawal && 'p-moveicon--in')} aria-hidden>
      <Icon />
    </span>
  )
}

/** Tabelul mișcărilor, același pe Acasă, la Tranzacții și la Sold. Rândul deschide detaliul. */
export function MoneyTable({ movements, empty }: { movements: Movement[]; empty: string }) {
  const [open, setOpen] = useState<Movement | null>(null)
  return (
    <>
      <DataTable
        isEmpty={movements.length === 0}
        empty={<p className="p-tableempty">{empty}</p>}
        columns={[{ label: 'Operațiune' }, { label: 'Client / destinație', desktop: true }, { label: 'Data', desktop: true }, { label: 'Metodă', desktop: true }, { label: 'Sumă', right: true }]}
      >
        {movements.map((movement) => {
          const income = movement.type === 'income' ? movement.income : null
          return (
            <OpenRow key={movement.id} onOpen={() => setOpen(movement)}>
              <OpenCell
                onOpen={() => setOpen(movement)}
                title={
                  <span className="p-row" style={{ gap: 10 }}>
                    <MovementIcon movement={movement} />
                    <span>
                      {movementLabel(movement)}
                      <span className="p-xs p-subtle p-openrow__sub">
                        {income ? income.rental.carLabel : 'Plăți online'}
                        <span className="p-show-sm"> · {formatDay(movement.day, false)}</span>
                      </span>
                    </span>
                  </span>
                }
              />
              <td className="p-hide-sm">{income?.rental.tenant.name ?? 'Contul firmei'}</td>
              <td className="p-hide-sm p-muted p-nowrap">{formatDay(movement.day)}</td>
              <td className="p-hide-sm">{income ? <MethodBadge method={income.method} /> : <Badge>Virament</Badge>}</td>
              <td className="p-r">
                <Money value={movement.amount} signed />
              </td>
            </OpenRow>
          )
        })}
      </DataTable>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? movementLabel(open) : ''} width={420}>
        {open && (
          <div className="p-stack" style={{ padding: 20, gap: 18 }}>
            <div className="p-figure p-figure--lg">
              <Money value={open.amount} signed />
            </div>
            {open.type === 'income' ? (
              <>
                <Lines
                  rows={[
                    ['Data', formatDay(open.day)],
                    ['Metodă', METHOD_LABEL[open.income.method]],
                    ['Client', open.income.rental.tenant.name],
                    ['Contract', open.income.rental.publicCode],
                    ['Mașină', open.income.rental.carLabel],
                    open.income.notes ? ['Observații', open.income.notes] : null,
                  ]}
                />
                <Button to={srlCarPath(open.income.rental.carId)}>Deschide mașina</Button>
              </>
            ) : (
              <Lines
                rows={[
                  ['Data', formatDay(open.day)],
                  ['Destinație', 'Contul firmei'],
                ]}
              />
            )}
          </div>
        )}
      </Sheet>
    </>
  )
}
