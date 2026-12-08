import { LuCloud, LuCloudOff } from 'react-icons/lu'

import type { AutosaveStatus } from '../../hooks/useAutosave'
import { autosaveLabel } from '../../hooks/useAutosave'
import { Spinner } from '../dashboard/pfa-ui'

/**
 * Starea salvării automate, într-o singură linie discretă (RL-06). Nu e un toast: salvarea se
 * întâmplă de zeci de ori pe pas. Singurul caz care cere o acțiune e eșecul.
 */
export function AutosaveIndicator({
  status,
  savedAt,
  onRetry,
}: {
  status: AutosaveStatus
  savedAt: Date | null
  onRetry: () => void
}) {
  const label = autosaveLabel(status, savedAt)
  if (label === null) return null

  return (
    <div aria-live="polite" className={status === 'error' ? 'o-autosave is-error' : 'o-autosave'}>
      {status === 'saving' ? <Spinner size="sm" /> : status === 'error' ? <LuCloudOff aria-hidden /> : <LuCloud aria-hidden />}
      <span>{label}</span>
      {status === 'error' && (
        <button type="button" onClick={onRetry} className="o-autosave__retry">
          Reîncearcă
        </button>
      )}
    </div>
  )
}
