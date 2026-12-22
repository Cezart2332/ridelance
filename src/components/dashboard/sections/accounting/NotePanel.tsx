import { receiptLabel } from '../../../../shared/accounting/ui/expenses/receiptLabel'
import { openDocument } from '../../../common/documentViewerBus'
import { Button, Note } from '../../pfa-ui'
import type { useExpenseForm } from './useExpenseForm'

/** Nota justificativă, în locul formularului de cheltuială: se leagă de bonul ei, nu de o plată. */
export function NotePanel({ form }: { form: ReturnType<typeof useExpenseForm> }) {
  const { draft, suggestion, saving } = form
  const receipts = suggestion?.receipts ?? []
  if (!draft) return null
  return (
    <>
      <Button variant="ghost" onClick={() => openDocument(draft.documentId, draft.originalFileName)}>
        Deschide nota
      </Button>
      {suggestion?.annexOfDocumentId ? (
        <div className="p-row p-row--between" style={{ gap: 12, flexWrap: 'wrap' }}>
          <span>Legată de bon</span>
          <span className="p-row" style={{ gap: 8 }}>
            <Button size="sm" onClick={() => openDocument(suggestion.annexOfDocumentId!, 'Bon')}>
              Deschide bonul
            </Button>
            <Button size="sm" variant="ghost" disabled={saving} onClick={() => void form.linkNote(null)}>
              Dezleagă
            </Button>
          </span>
        </div>
      ) : (
        <>
          {receipts.length === 0 && <Note tone="warn">Încarcă bonul la care se referă nota.</Note>}
          {receipts.map((receipt) => (
            <div key={receipt.documentId} className="p-row p-row--between" style={{ gap: 12, flexWrap: 'wrap' }}>
              <span>{receiptLabel(receipt)}</span>
              <span className="p-row" style={{ gap: 8 }}>
                <Button size="sm" variant="ghost" onClick={() => openDocument(receipt.documentId, receipt.fileName)}>
                  Deschide bonul
                </Button>
                <Button size="sm" variant="primary" disabled={saving} onClick={() => void form.linkNote(receipt.documentId)}>
                  Leagă de bon
                </Button>
              </span>
            </div>
          ))}
          <Button size="sm" variant="ghost" disabled={saving} onClick={form.notANote}>
            Nu e notă, e bon sau factură
          </Button>
        </>
      )}
    </>
  )
}
