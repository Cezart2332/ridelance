import { useState } from 'react'

import { Button, Dialog, Field, Note, Textarea } from '../../../components/dashboard/pfa-ui'
import { adminAccountsService } from '../../../services/adminAccounts.service'
import { getErrorMessage } from '../../../utils/errorHandler'

/**
 * Închiderea sau redeschiderea contului unui client. „Ștergerea” e o închidere: accesul se oprește,
 * datele rămân — dialogul o spune înainte de confirmare.
 */
export function CloseAccountDialog({
  target,
  onClose,
  onDone,
}: {
  target: { userId: string; name: string; action: 'close' | 'reopen' } | null
  onClose: () => void
  onDone: (message: string) => void
}) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const closing = target?.action === 'close'

  const submit = async () => {
    if (!target) return
    setBusy(true)
    setError(null)
    try {
      if (closing) await adminAccountsService.closeAccount(target.userId, reason.trim())
      else await adminAccountsService.reopenAccount(target.userId)
      setReason('')
      onDone(closing ? `Contul „${target.name}” a fost închis. Datele rămân păstrate.` : `Contul „${target.name}” a fost redeschis.`)
    } catch (err) {
      setError(getErrorMessage(err, closing ? 'Nu am putut închide contul.' : 'Nu am putut redeschide contul.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={target !== null}
      onClose={busy ? () => {} : onClose}
      title={closing ? `Închide contul ${target?.name ?? ''}` : `Redeschide contul ${target?.name ?? ''}`}
      width={460}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Anulează
          </Button>
          <Button type="submit" variant={closing ? 'danger' : 'primary'} loading={busy}>
            {closing ? 'Închide contul' : 'Redeschide'}
          </Button>
        </>
      }
    >
      <div className="p-stack">
        <p className="p-muted">
          {closing
            ? 'Autentificarea se oprește, abonamentul se anulează în Stripe, anunțurile se retrag. Dosarul, documentele, plățile și facturile rămân.'
            : 'Clientul se poate autentifica din nou. Abonamentul și anunțurile le repornește el.'}
        </p>
        {closing && (
          <Field label="Motiv (intern)" htmlFor="close-reason">
            <Textarea id="close-reason" value={reason} maxLength={500} rows={2} onChange={(event) => setReason(event.target.value)} />
          </Field>
        )}
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}
