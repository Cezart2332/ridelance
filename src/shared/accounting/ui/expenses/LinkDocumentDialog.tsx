import { useState } from 'react'
import { LuFileText, LuUpload } from 'react-icons/lu'

import { Button, Dialog, IconButton } from '../../../../components/dashboard/pfa-ui'
import { AddExpenseDialog } from '../../../../components/dashboard/sections/accounting/AddExpenseDialog'
import type { DeductibleExpense } from '../../../../services/expense.service'
import { formatDate, formatLei } from '../../format'
import { EmptyText, ErrorBlock, LoadingBlock } from '../components'
import { useAction } from '../notify'
import { duplicateText } from './duplicateText'
import { documentsFor, isWaiting, type OpenDocument, type PaymentRow } from './expenseLinks'
import { openExpenseFile } from './openExpenseFile'
import { linkDocument, paymentLabel, paymentToLink, useExpenseDocuments } from './useExpenseDocuments'

/** „Asociază document” pe o plată: documentele care i se potrivesc sau unul nou, încărcat pe loc. */
export function LinkDocumentDialog({ pfaId, payment, onClose, onLinked }: { pfaId: string; payment: PaymentRow; onClose: () => void; onLinked: () => void }) {
  const { busy, run } = useAction()
  const documents = useExpenseDocuments(pfaId)
  /** Fișa de completat (categorie, partea personală): document existent sau `new`. */
  const [form, setForm] = useState<DeductibleExpense | 'new' | null>(null)
  const matches = documentsFor(payment, documents.open)

  if (form) {
    return (
      <AddExpenseDialog
        pfaRegistrationId={pfaId}
        expense={form === 'new' ? undefined : form}
        approveDocument
        linkTo={paymentToLink(payment)}
        onClose={onClose}
        onSaved={onLinked}
      />
    )
  }

  const choose = async (document: OpenDocument) => {
    if (document.expense) {
      setForm(document.expense)
      return
    }
    if (await run(document.id, () => linkDocument(pfaId, document, payment), 'Documentul a fost asociat plății.')) {
      onLinked()
      onClose()
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Asociază document"
      width={620}
      footer={
        <>
          <Button onClick={onClose}>Închide</Button>
          <Button variant="primary" disabled={busy !== null} onClick={() => setForm('new')}>
            <LuUpload aria-hidden /> Încarcă document nou
          </Button>
        </>
      }
    >
      <div className="ac-stack">
        <strong>{paymentLabel(payment)}</strong>
        {documents.error && <ErrorBlock message={documents.error} onRetry={documents.reload} />}
        {!documents.data && !documents.error && <LoadingBlock />}
        {documents.data && matches.length === 0 && <EmptyText>Niciun document încărcat nu se potrivește cu plata.</EmptyText>}
        {matches.length > 0 && (
          <ul className="ac-doclist" aria-label="Documente potrivite">
            {matches.map((document) => (
              <li key={`${document.kind}-${document.id}`} className="ac-docrow">
                <IconButton size="sm" icon={LuFileText} label="Deschide documentul" onClick={() => void run(`open-${document.id}`, () => openExpenseFile(document))} />
                <DocumentText document={document} />
                <Button size="sm" variant="primary" disabled={busy !== null} loading={busy === document.id} onClick={() => void choose(document)}>
                  Asociază
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  )
}

/** Furnizorul, felul documentului, data și suma, pe un rând. */
export function DocumentText({ document }: { document: OpenDocument }) {
  const kind = document.kind === 'E_FACTURA' ? 'e-Factura' : document.expense?.isNote ? 'Notă justificativă' : null
  return (
    <span className="ac-docrow__text">
      <strong>{document.supplier ?? document.fileName ?? 'Document necitit'}</strong>
      <span className="ac-muted">
        {[kind, document.number, document.date && formatDate(document.date), document.amount === null ? 'sumă necitită' : formatLei(document.amount), document.expense?.noteDocumentId && 'cu notă justificativă', isWaiting(document) && 'așteaptă plata din bancă'].filter(Boolean).join(' · ')}
      </span>
      {document.summary && (
        <span className="ac-docrow__items" title={document.summary}>
          {document.summary}
        </span>
      )}
      {document.duplicate && <span style={{ color: 'var(--warn)' }}>Posibil duplicat: {duplicateText(document.duplicate)}</span>}
    </span>
  )
}
