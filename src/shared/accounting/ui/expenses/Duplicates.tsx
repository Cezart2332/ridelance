import { LuFileText } from 'react-icons/lu'

import { IconButton } from '../../../../components/dashboard/pfa-ui'
import type { DuplicateOf } from '../../api/types'
import { ConfirmDialog } from '../components'
import { useAction, useNotify } from '../notify'
import { duplicateText } from './duplicateText'
import { openExpenseFile } from './openExpenseFile'

/** Ce se șterge și ce rămâne. */
export interface Removal {
  /** Fișierul care se șterge, de deschis pentru comparație. */
  documentId: string | null
  label: string
  original: DuplicateOf
  remove: () => Promise<void>
}

/** „Șterge” pe un posibil duplicat: cele două documente, unul lângă altul, apoi confirmarea. */
export function RemoveDuplicateDialog({ removal, onClose, onRemoved }: { removal: Removal | null; onClose: () => void; onRemoved: () => void }) {
  const notify = useNotify()
  const { busy, run } = useAction()
  const original = removal?.original

  const open = (sourceId: string, kind: 'DOCUMENT' | 'E_FACTURA', fileName: string | null) =>
    void run('open', () => openExpenseFile({ kind, sourceId, fileName }))

  return (
    <ConfirmDialog
      open={removal !== null}
      title="Ștergi duplicatul?"
      confirmLabel="Șterge"
      onClose={onClose}
      onConfirm={async () => {
        await removal!.remove()
        notify('Duplicatul a fost șters.', 'success')
        onRemoved()
      }}
      message={
        removal && original ? (
          <ul className="ac-doclist">
            <li className="ac-docrow">
              {removal.documentId && (
                <IconButton size="sm" icon={LuFileText} label="Deschide documentul care se șterge" disabled={busy !== null} onClick={() => open(removal.documentId!, 'DOCUMENT', null)} />
              )}
              <span className="ac-docrow__text">
                <span className="p-neg">Se șterge</span>
                <strong>{removal.label}</strong>
              </span>
            </li>
            <li className="ac-docrow">
              {(original.documentId || original.eFacturaMessageId) && (
                <IconButton
                  size="sm"
                  icon={LuFileText}
                  label="Deschide documentul care rămâne"
                  disabled={busy !== null}
                  onClick={() =>
                    original.documentId ? open(original.documentId, 'DOCUMENT', original.fileName) : open(original.eFacturaMessageId!, 'E_FACTURA', null)
                  }
                />
              )}
              <span className="ac-docrow__text">
                <span className="ac-muted">Rămâne</span>
                <strong>{duplicateText(original)}</strong>
              </span>
            </li>
          </ul>
        ) : null
      }
    />
  )
}
