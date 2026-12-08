import { useState } from 'react'

import { accountingApi } from '../../api/accountingApi'
import { formatLei } from '../../format'
import { INVENTORY_STATUS, REF_STATUS } from '../../statusLabels'
import { Chip } from '../components'
import { useApi } from '../useApi'
import { RegisterExceptionsDialog } from './RegisterExceptionsDialog'

/**
 * Registre §8: RJIP de rezolvat · REF · Inventar de confirmat · Active în clasificare. Fiecare insignă
 * cu ceva de făcut duce la lista ei; contorul se reîncarcă după fiecare rezolvare.
 */
export function RegisterStatusBar({
  pfaId,
  year,
  version = 0,
  readOnly = false,
  onChanged,
}: {
  pfaId: string
  year: number
  version?: number
  readOnly?: boolean
  onChanged?: () => void
}) {
  const [own, setOwn] = useState(0)
  const [exceptionsOpen, setExceptionsOpen] = useState(false)
  const status = useApi(() => accountingApi.registers.status(pfaId, year), [pfaId, year, version, own])
  const data = status.data
  if (!data) return null

  const changed = () => {
    setOwn((value) => value + 1)
    onChanged?.()
  }
  const go = (...ids: string[]) => {
    const target = ids.map((id) => document.getElementById(id)).find((element) => element !== null)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const unclassified = data.unclassified ?? 0
  const refLabel =
    unclassified > 0
      ? `REF provizoriu · net ${formatLei(data.refNet)} · ${unclassified} neclasificate`
      : `REF ${REF_STATUS[data.refStatus].label.toLowerCase()} · net ${formatLei(data.refNet)}`

  return (
    <div className="ac-row">
      <Chip
        tone={data.rjipOk ? 'pos' : 'warn'}
        outline={data.rjipOk}
        label={data.rjipOk ? 'RJIP OK' : `RJIP: ${data.rjipExceptions} de rezolvat`}
        onClick={data.rjipOk ? undefined : () => setExceptionsOpen(true)}
      />
      <Chip tone={unclassified > 0 ? 'warn' : 'neutral'} outline label={refLabel} onClick={unclassified > 0 ? () => setExceptionsOpen(true) : undefined} />
      {data.inventory && <Chip tone="warn" label={`Inventar: ${INVENTORY_STATUS[data.inventory].label.toLowerCase()}`} onClick={() => go('registers-inventory')} />}
      <Chip
        tone={data.assetsInClassification > 0 ? 'warn' : 'neutral'}
        label={`Active în clasificare: ${data.assetsInClassification}`}
        onClick={
          data.assetsInClassification > 0
            ? () => go('registers-asset-candidate', 'registers-asset-pending', 'registers-asset-candidates', 'registers-assets')
            : undefined
        }
      />
      {data.yearStatus === 'CLOSED' && <Chip tone="pos" label={`Anul ${year} închis`} />}
      <RegisterExceptionsDialog pfaId={pfaId} year={year} open={exceptionsOpen} readOnly={readOnly} onClose={() => setExceptionsOpen(false)} onChanged={changed} />
    </div>
  )
}
