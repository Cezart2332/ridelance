import { Dialog } from '../../../../components/dashboard/pfa-ui'

import type { DeclarationSummary } from '../../api/types'
import { formatLei } from '../../format'
import { DeclarationCard } from '../declarations/DeclarationCard'
import { useAccountingNav } from '../navigation'
import { Panel, StatusPill } from './parts'
import { declarationCell } from './status'

/** Declarațiile lunii: un rând pe declarație; cardul complet (validare, semnare, recipisă) se deschide peste pagină. */
export function MonthDeclarations({
  declarations,
  readOnly,
  onChanged,
}: {
  declarations: DeclarationSummary[]
  readOnly: boolean
  onChanged: () => void
}) {
  const nav = useAccountingNav()
  const openType = nav.declarationType
  const opened = declarations.find((declaration) => declaration.type === openType) ?? null

  return (
    <Panel>
      <h2 className="ac-panelhead">Declarații</h2>
      {declarations.map((declaration) => {
        const cell = declarationCell({
          declarationId: declaration.declarationId,
          versionId: declaration.currentVersionId,
          status: declaration.status,
          amount: declaration.amount,
        })
        return (
          <button
            key={declaration.type}
            type="button"
            className="ac-listbtn"
            onClick={() => nav.setParam('declaratie', declaration.type)}
            aria-label={`Deschide ${declaration.type}`}
          >
            <span style={{ flexGrow: 1, fontSize: 13, fontWeight: 500 }}>{declaration.type}</span>
            <span className="ac-num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
              {declaration.type !== 'D390' && declaration.amount !== null ? formatLei(declaration.amount) : ''}
            </span>
            <span style={{ minWidth: 104, display: 'flex', justifyContent: 'flex-end' }}>
              <StatusPill cell={cell} />
            </span>
          </button>
        )
      })}

      <Dialog open={opened !== null} onClose={() => nav.setParam('declaratie', null)} title={opened?.type ?? ''} width={900}>
        {opened && <DeclarationCard summary={opened} readOnly={readOnly} onChanged={onChanged} />}
      </Dialog>
    </Panel>
  )
}
