import { useState } from 'react'

import type { DocumentSummary } from '../../../../services/document.service'
import { formatDocumentCategory } from '../../../../utils/formatters'
import { Button, Dialog, Field, Note, Textarea } from '../../pfa-ui'

/**
 * Respingerea unui document, cu motiv. Motivul e obligatoriu și ajunge la client lângă document,
 * în notificare și pe email.
 */
export function DocumentRejectDialog({
  document,
  onClose,
  onConfirm,
}: {
  document: DocumentSummary | null
  onClose: () => void
  onConfirm: (document: DocumentSummary, note: string) => Promise<boolean>
}) {
  // Montat din nou la fiecare document (vezi `key` la apelant), deci pornește mereu gol.
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  const submit = async () => {
    if (!document || !note.trim() || saving) return
    setSaving(true)
    setError(false)
    try {
      if (await onConfirm(document, note.trim())) onClose()
      else setError(true)
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={document !== null}
      onClose={saving ? () => {} : onClose}
      width={560}
      title="Respinge documentul"
      subtitle={document ? <span style={{ overflowWrap: 'anywhere' }}>{document.originalFileName} · {formatDocumentCategory(document.category)}</span> : undefined}
      onSubmit={() => void submit()}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>
            Anulează
          </Button>
          <Button variant="danger" type="submit" disabled={!note.trim() || saving} loading={saving}>
            {saving ? 'Se salvează…' : 'Respinge documentul'}
          </Button>
        </>
      }
    >
      <div className="p-stack" style={{ gap: 12 }}>
        <Field label="Motivul respingerii" hint={`${note.length}/1024`}>
          <Textarea
            rows={3}
            autoFocus
            required
            disabled={saving}
            maxLength={1024}
            placeholder="Ex.: Poza e neclară, nu se citește data expirării."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        {error && <Note tone="neg">Documentul nu a putut fi respins. Motivul a fost păstrat; încearcă din nou.</Note>}
      </div>
    </Dialog>
  )
}
