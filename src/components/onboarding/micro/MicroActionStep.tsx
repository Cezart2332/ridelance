import { useState } from 'react'
import { LuCircleCheck } from 'react-icons/lu'

import { getErrorMessage } from '../../../utils/errorHandler'
import { Button, Dialog, Note } from '../../dashboard/pfa-ui'
import type { MicroStepContext, MicroStepDef } from '../microStepTypes'

/**
 * Un ecran al cărui conținut e o singură acțiune: generează dosarul, marchează depunerea,
 * trimite la verificare.
 *
 * Butonul e ecranul, nu footerul. Odată executată, acțiunea nu mai are ce oferi: se transformă
 * în confirmare, iar mersul mai departe rămâne pe „Continuă". Așa nu se poate apăsa de două ori
 * ceva care a mers deja.
 *
 * `lines` explică ce se întâmplă la click, când asta nu e evident din eticheta butonului — cazul
 * pachetul de semnături, unde apăsarea pornește trimiterea.
 */
export function MicroActionStep({
  def,
  context,
  done,
  onDone,
}: {
  def: MicroStepDef
  context: MicroStepContext
  /** `isDone` din config, citit din starea serverului — nu din faptul că s-a apăsat. */
  done: boolean
  onDone: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  if (!def.action) return null

  const enabled = def.action.enabledWhen?.(context) ?? true

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      await def.action?.run(context)
      if (def.action?.successDialog) setDialogOpen(true)
      await onDone()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut face asta. Încearcă din nou.'))
    } finally {
      setBusy(false)
    }
  }

  const lines = def.lines?.(context) ?? []

  return (
    <div className="o-stack" style={{ gap: 16 }}>
      {lines.map((line) => (
        <p key={line} className="o-lines">
          {line}
        </p>
      ))}

      {error && <Note tone="neg">{error}</Note>}

      {done ? (
        <Note tone="pos" icon={LuCircleCheck}>
          Gata.
        </Note>
      ) : (
        <Button variant="primary" size="lg" className="o-bigcta" onClick={() => void run()} disabled={busy || !enabled}>
          {busy ? def.action.busyLabel : def.action.label}
        </Button>
      )}

      {def.action.successDialog && (
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title={def.action.successDialog.title}
          width={440}
          footer={
            <Button variant="primary" onClick={() => setDialogOpen(false)}>
              Am înțeles
            </Button>
          }
        >
          <p className="o-dialogtext">{def.action.successDialog.message}</p>
        </Dialog>
      )}
    </div>
  )
}
