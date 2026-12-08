import { useEffect, useState } from 'react'

import { expenseService, type DeductibleExpense } from '../../../services/expense.service'
import { documentService } from '../../../services/document.service'
import { openDocument } from '../../common/documentViewerBus'
import { AddExpenseDialog } from './accounting/AddExpenseDialog'
import { documentStatusLabel } from '../../../utils/documentStatus'
import type { DocumentSummary } from '../../../services/document.service'
import { DocumentRejectDialog } from './admin/DocumentRejectDialog'
import { getErrorMessage } from '../../../utils/errorHandler'
import { Badge, Button, Field, Note, Select, Spinner, cx } from '../pfa-ui'

export function DeductibleExpensesPanel({ year: propYear, month: propMonth, pfaRegistrationId, contabilContext, onSnackbar, onChanged }: {
  year?: number; month?: number; pfaRegistrationId: string | null
  contabilContext?: { userId: string; pfaRegistrationId: string }
  onSnackbar?: (message: string, severity: 'success' | 'error') => void
  onChanged?: () => void
}) {
  const now = new Date()
  const pfaId = contabilContext?.pfaRegistrationId ?? pfaRegistrationId
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [loaded, setLoaded] = useState<{ key: string; items: DeductibleExpense[]; error: string | null }>({ key: '', items: [], error: null })
  const [error, setError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState<DeductibleExpense | 'new' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [syncNotes, setSyncNotes] = useState<string[]>([])
  /** Cheltuiala pe care o respingi acum: motivul e obligatoriu și ajunge la client. */
  const [rejecting, setRejecting] = useState<DeductibleExpense | null>(null)
  const actualYear = propYear ?? year, actualMonth = propMonth ?? month
  const key = `${pfaId}|${actualYear}|${actualMonth}|${revision}`
  const items = pfaId && loaded.key === key ? loaded.items : []
  const loading = Boolean(pfaId) && loaded.key !== key
  useEffect(() => {
    let cancelled = false
    if (!pfaId) return
    expenseService.getByPfa(pfaId, actualYear, actualMonth).then((data) => { if (!cancelled) setLoaded({ key, items: data, error: null }) })
      .catch((cause) => { if (!cancelled) setLoaded({ key, items: [], error: getErrorMessage(cause, 'Nu am putut încărca cheltuielile.') }) })
    return () => { cancelled = true }
  }, [pfaId, actualYear, actualMonth, key])
  const reload = () => { setRevision((value) => value + 1); onChanged?.() }
  /** Respinge documentul cheltuielii, cu motiv. Întoarce `false` ca dialogul să păstreze textul la eroare. */
  async function reject(item: DeductibleExpense, note: string): Promise<boolean> {
    setBusy(item.id)
    try {
      await documentService.updateStatus(item.documentId, 'Rejected', note)
      reload()
      onSnackbar?.('Cheltuiala a fost respinsă. Clientul vede motivul.', 'success')
      return true
    } catch (cause) {
      setError(getErrorMessage(cause, 'Respingerea nu a putut fi salvată.'))
      return false
    } finally {
      setBusy(null)
    }
  }
  const years = [now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2]
  return (
    <div className="p-stack" style={{ gap: 14 }}>
      <div className="p-row p-row--between p-row--wrap" style={{ gap: 12 }}>
        <h2 className="p-card__title">Cheltuieli și documente justificative</h2>
        <div className="p-row p-row--wrap" style={{ gap: 8 }}>
          <Button disabled={!pfaId || busy === 'sync'} loading={busy === 'sync'} onClick={async () => {
            if (!pfaId) return
            setBusy('sync'); setError(null)
            try { setSyncNotes(await expenseService.syncSources(pfaId)); reload() }
            catch (cause) { setError(getErrorMessage(cause, 'Sincronizarea a eșuat.')) }
            finally { setBusy(null) }
          }}>Sincronizează plăți și facturi ANAF</Button>
          <Button variant="primary" disabled={!pfaId} onClick={() => setEditing('new')}>Adaugă cheltuială</Button>
        </div>
      </div>
      <Note>Poți verifica și corecta cheltuielile pe parcursul lunii. Confirmarea documentului și înregistrarea plății se fac din „Verifică / modifică”. Categoria și regulile PFA-ului stabilesc partea deductibilă din REF.</Note>
      {propYear == null && propMonth == null && (
        <div className="p-row" style={{ gap: 12 }}>
          <Field label="An">
            <Select aria-label="An" value={String(year)} onValueChange={(value) => setYear(Number(value))} options={years.map((y) => ({ value: String(y), label: String(y) }))} />
          </Field>
          <Field label="Lună">
            <Select
              aria-label="Lună"
              value={String(month)}
              onValueChange={(value) => setMonth(Number(value))}
              options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: new Date(2026, i, 1).toLocaleDateString('ro-RO', { month: 'long' }) }))}
            />
          </Field>
        </div>
      )}
      {error && <Note tone="neg">{error}</Note>}
      {loaded.key === key && loaded.error && <Note tone="neg">{loaded.error}</Note>}
      {syncNotes.map((note, index) => <Note key={index}>{note}</Note>)}
      {loading ? <Spinner /> : !items.length ? <p>Nu există cheltuieli pentru {actualMonth}/{actualYear}.</p> : items.map((item) => {
        const rejected = item.documentStatus.toLowerCase() === 'rejected'
        const verified = item.documentStatus.toLowerCase() === 'verified'
        return (
          <div key={item.id} className={cx('p-card p-expense', rejected && 'is-rejected')}>
            {/* Statusul lângă titlu, nu în colțul opus: pe un ecran lat nu se vedea că s-a respins. */}
            <div className="p-row p-row--wrap" style={{ gap: 8 }}>
              <strong style={{ overflowWrap: 'anywhere' }}>{item.itemName}</strong>
              <Badge tone={rejected ? 'neg' : verified ? 'pos' : 'neutral'}>{rejected ? 'Respinsă' : documentStatusLabel(item.documentStatus)}</Badge>
            </div>
            <p>{item.supplierName ?? 'Furnizor de completat'} · {item.expenseDate ?? 'Dată de completat'} · {item.amountRon == null ? 'Sumă de completat' : `${item.amountRon.toLocaleString('ro-RO')} lei`} · {item.deductibleLabel}</p>
            {rejected ? (
              // Respinsă: nu mai are nimic de verificat sau aprobat. Clientul încarcă un document nou.
              <p className="p-neg">{item.documentReviewNote ? `Motiv: ${item.documentReviewNote}` : 'Documentul a fost respins.'}</p>
            ) : (
              <>
                <p className="p-muted">{item.ledgerEntryId ? `Plată în RJIP: ${item.paymentDate ?? '—'} · ${item.paymentMethod === 'Cash' ? 'numerar' : 'bancă'} · ${item.deductibleAmount == null ? 'Deductibilitatea necesită verificare' : `Deductibil în REF: ${item.deductibleAmount.toLocaleString('ro-RO')} lei`}` : 'Document salvat; plata nu este încă asociată în RJIP. Verifică situația plății.'}</p>
                <div className="p-row p-row--wrap" style={{ gap: 8 }}>
                  <Button variant="ghost" onClick={() => openDocument(item.documentId, item.originalFileName)}>Vezi documentul</Button>
                  <Button onClick={() => setEditing(item)}>Verifică / modifică</Button>
                  {contabilContext && (
                    <>
                      <Button variant="ghost" disabled={busy === item.id} onClick={() => setEditing(item)}>Aprobă cheltuiala</Button>
                      <Button variant="ghost" className="p-neg" disabled={busy === item.id} onClick={() => setRejecting(item)}>Respinge</Button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )
      })}
      <DocumentRejectDialog
        key={rejecting?.id ?? 'none'}
        document={rejecting ? ({ id: rejecting.documentId, category: rejecting.itemName, originalFileName: rejecting.originalFileName } as unknown as DocumentSummary) : null}
        onClose={() => setRejecting(null)}
        onConfirm={(_, note) => (rejecting ? reject(rejecting, note) : Promise.resolve(false))}
      />
      {editing && <AddExpenseDialog pfaRegistrationId={pfaId} expense={editing === 'new' ? undefined : editing} approveDocument={Boolean(contabilContext)} onClose={() => setEditing(null)} onSaved={() => reload()} />}
    </div>
  )
}
