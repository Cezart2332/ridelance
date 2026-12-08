import { useEffect, useState } from 'react'

import { Button, Dialog, Note, Spinner } from '../../components/dashboard/pfa-ui'
import '../accounting/ui/accounting.css'
import {
  fiscalProfileService,
  type FiscalProfileMode,
  type FiscalProfileRevision,
} from '../../services/fiscalProfile.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { ROLE_LABEL, answerLabel, fieldLabel } from './schema'

interface Props {
  open: boolean
  mode: FiscalProfileMode
  taxYear: number
  pfaId?: string
  onClose: () => void
}

/** Istoricul reviziilor: când, cine (nume și rol), ce s-a schimbat (vechi → nou) și de ce. */
export function FiscalProfileHistoryDialog({ open, mode, taxYear, pfaId, onClose }: Props) {
  const [state, setState] = useState<{ items: FiscalProfileRevision[] | null; error: string | null }>({ items: null, error: null })

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    fiscalProfileService
      .revisions(mode, taxYear, pfaId)
      .then((items) => !cancelled && setState({ items, error: null }))
      .catch((err: unknown) => !cancelled && setState({ items: [], error: getErrorMessage(err, 'Nu am putut încărca istoricul.') }))
    return () => {
      cancelled = true
      setState({ items: null, error: null })
    }
  }, [open, mode, taxYear, pfaId])

  return (
    <Dialog open={open} onClose={onClose} title={`Istoric profil fiscal ${taxYear}`} width={600} footer={<Button onClick={onClose}>Închide</Button>}>
      <div className="ac-stack">
        {state.items === null && (
          <div className="ac-loading">
            <Spinner />
          </div>
        )}
        {state.error && <Note tone="neg">{state.error}</Note>}
        {state.items?.length === 0 && !state.error && <p className="ac-empty">Nicio modificare încă.</p>}
        {state.items?.map((revision) => (
          <article key={revision.revision} className="ac-rev">
            <p className="ac-rev__head">
              {new Date(revision.createdAtUtc).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })}
              {' · '}
              {revision.actor.name} ({ROLE_LABEL[revision.actor.role] ?? revision.actor.role})
            </p>
            {revision.reason && <p className="ac-text ac-muted">Motiv: {revision.reason}</p>}
            <ul className="ac-list">
              {revision.changes.length === 0 && <li>Confirmare fără modificări.</li>}
              {revision.changes.map((change) => (
                <li key={change.field}>
                  {fieldLabel(change.field)}: <s>{answerLabel(change.field, change.oldValue)}</s> → <strong>{answerLabel(change.field, change.newValue)}</strong>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </Dialog>
  )
}
