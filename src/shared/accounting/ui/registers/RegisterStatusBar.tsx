import { accountingApi } from '../../api/accountingApi'
import { formatLei } from '../../format'
import { INVENTORY_STATUS, REF_STATUS } from '../../statusLabels'
import { Chip } from '../components'
import { useApi } from '../useApi'

/**
 * Registre §8: RJIP de rezolvat · REF · Inventar de confirmat · Active în clasificare. RJIP și REF doar
 * numără: rândurile se rezolvă în registru, la vedere.
 */
export function RegisterStatusBar({
  pfaId,
  year,
  version = 0,
}: {
  pfaId: string
  year: number
  version?: number
}) {
  const status = useApi(() => accountingApi.registers.status(pfaId, year), [pfaId, year, version])
  const data = status.data
  if (!data) return null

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
      />
      <Chip tone={unclassified > 0 ? 'warn' : 'neutral'} outline label={refLabel} />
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
    </div>
  )
}
