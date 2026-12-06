import { useState } from 'react'
import { LuPaperclip } from 'react-icons/lu'

import { Button, Dialog, Field, FilePick, Input, Note, Segmented, Select, Textarea } from '../../../components/dashboard/pfa-ui'
import { adminOverviewService } from '../../../services/adminOverview.service'
import { documentService, type DocumentSummary } from '../../../services/document.service'
import { pfaService } from '../../../services/pfa.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { validateRomanianCIF } from '../../../utils/validation'
import type { ClientSummary } from './clientModel'

/** Aprobarea sau respingerea dosarului PFA. La aprobare: CUI-ul și certificatul de înregistrare. */
export function ReviewDialog({
  client,
  action,
  documents,
  onClose,
  onDone,
}: {
  client: ClientSummary
  action: 'Approved' | 'Rejected' | null
  documents: DocumentSummary[]
  onClose: () => void
  onDone: (status: 'Approved' | 'Rejected') => void
}) {
  // La „Am PFA" OCR-ul a completat deja CUI-ul din certificat: adminul confirmă, nu retastează.
  const [cui, setCui] = useState(client.cui ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const approving = action === 'Approved'

  /** Certificatul încărcat de client: nu se mai cere încă o dată. */
  const existing = documents
    .filter((doc) => doc.category === 'CertificatInregistrare' && doc.status.toLowerCase() !== 'rejected')
    .sort((a, b) => new Date(b.uploadedAtUtc).getTime() - new Date(a.uploadedAtUtc).getTime())[0]

  const submit = async () => {
    if (!action) return
    if (approving) {
      const valid = validateRomanianCIF(cui)
      if (typeof valid === 'string') return setError(valid)
      if (!file && !existing) return setError('Certificatul de înregistrare este obligatoriu pentru aprobare.')
    }
    setBusy(true)
    setError(null)
    try {
      let documentId: string | undefined
      if (approving && file) documentId = (await documentService.upload(file, 'CertificatInregistrare', client.id, client.userId)).documentId
      await pfaService.updateStatus(client.id, action, note || undefined, approving ? cui : undefined, documentId)
      onDone(action)
    } catch (err) {
      setError(getErrorMessage(err, 'Actualizarea statusului a eșuat. Încearcă din nou.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={action !== null}
      onClose={busy ? () => {} : onClose}
      title={approving ? 'Aprobă dosarul PFA' : 'Respinge dosarul PFA'}
      width={480}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Anulează
          </Button>
          <Button type="submit" variant={approving ? 'primary' : 'danger'} loading={busy}>
            {approving ? 'Aprobă' : 'Respinge'}
          </Button>
        </>
      }
    >
      <div className="p-stack">
        {approving && (
          <>
            <Field label="CUI" htmlFor="review-cui">
              <Input id="review-cui" value={cui} placeholder="RO12345678" onChange={(event) => setCui(event.target.value)} />
            </Field>
            <Field label="Certificat de înregistrare">
              <FilePick accept=".pdf,.jpg,.jpeg,.png" onFile={setFile}>
                {(open) => (
                  <button type="button" className="a-file" onClick={open}>
                    <LuPaperclip aria-hidden />
                    <span className="p-ellipsis">{file ? file.name : existing ? existing.originalFileName : 'Atașează certificatul'}</span>
                    <span className="a-file__action">{file || existing ? 'Înlocuiește' : 'Alege'}</span>
                  </button>
                )}
              </FilePick>
            </Field>
          </>
        )}
        <Field label="Notă pentru client" htmlFor="review-note">
          <Textarea id="review-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}

export type AccountAction = 'plan' | 'discount' | 'suspend' | 'reactivate' | 'note'

const TITLE: Record<AccountAction, string> = {
  plan: 'Schimbă planul',
  discount: 'Aplică o reducere',
  suspend: 'Suspendă contul',
  reactivate: 'Reactivează contul',
  note: 'Note interne',
}

/** Plan, reducere, suspendare, reactivare și notele interne: un dialog, câmpurile acțiunii alese. */
export function AccountActionDialog({ client, action, note: savedNote, onClose, onDone }: { client: ClientSummary; action: AccountAction | null; note: string; onClose: () => void; onDone: () => void }) {
  const [plan, setPlan] = useState<'pfaalone' | 'pfafull'>('pfafull')
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent')
  const [value, setValue] = useState('10')
  const [note, setNote] = useState(action === 'note' ? savedNote : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!action) return
    setBusy(true)
    setError(null)
    try {
      if (action === 'plan') await adminOverviewService.changePfaPlan(client.id, plan, 'next_cycle')
      else if (action === 'discount') await adminOverviewService.applyPfaDiscount(client.id, { type: discountType, value: Number(value.replace(',', '.')), note })
      else if (action === 'suspend') await adminOverviewService.suspendPfa(client.id, note)
      else if (action === 'reactivate') await adminOverviewService.reactivatePfa(client.id, note)
      else await adminOverviewService.updatePfaInternalNote(client.id, note)
      onDone()
    } catch (err) {
      setError(getErrorMessage(err, 'Acțiunea nu a putut fi salvată. Încearcă din nou.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={action !== null}
      onClose={busy ? () => {} : onClose}
      title={action ? TITLE[action] : ''}
      width={440}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Anulează
          </Button>
          <Button type="submit" variant={action === 'suspend' ? 'danger' : 'primary'} loading={busy}>
            {action === 'suspend' ? 'Suspendă' : 'Salvează'}
          </Button>
        </>
      }
    >
      <div className="p-stack">
        {action === 'plan' && (
          <Field label="Plan nou, din următorul ciclu" htmlFor="action-plan">
            <Select id="action-plan" value={plan} onValueChange={(next) => setPlan(next as 'pfaalone' | 'pfafull')} options={[
              { value: 'pfaalone', label: 'PFAlone' },
              { value: 'pfafull', label: 'PFA Full' },
            ]} />
          </Field>
        )}
        {action === 'discount' && (
          <>
            <Segmented label="Tip reducere" value={discountType} onChange={setDiscountType} options={[
              { value: 'percent', label: 'Procent' },
              { value: 'fixed', label: 'Sumă fixă' },
            ]} />
            <Field label={discountType === 'percent' ? 'Valoare (%)' : 'Valoare (lei)'} htmlFor="action-value">
              <Input id="action-value" inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} />
            </Field>
          </>
        )}
        {action && action !== 'plan' && (
          <Field label={action === 'note' ? 'Note interne' : 'Notă'} htmlFor="action-note">
            <Textarea id="action-note" rows={action === 'note' ? 6 : 3} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        )}
        {error && <Note tone="neg">{error}</Note>}
      </div>
    </Dialog>
  )
}
