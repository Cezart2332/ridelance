import { useRef } from 'react'
import { Alert, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material'
import type { DeductibleExpense } from '../../../../services/expense.service'
import { openDocument } from '../../../common/documentViewerBus'
import { useExpenseForm, type ExpensePayment } from './useExpenseForm'

/** Formularul de verificare pentru contabil (MUI). PFA-ul folosește `ExpenseDialog`. */
export function AddExpenseDialog({ pfaRegistrationId, expense, approveDocument = false, onClose, onSaved }: {
  pfaRegistrationId: string | null
  expense?: DeductibleExpense
  approveDocument?: boolean
  onClose: () => void
  onSaved: (expense: DeductibleExpense) => void
}) {
  const form = useExpenseForm({ pfaRegistrationId, expense, approveDocument, onSaved, onClose })
  const { draft, suggestion, chosen, loading, reading, saving, error, notice, canSave, fields, payment, bankId } = form
  const input = useRef<HTMLInputElement>(null)

  return <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose}>
    <DialogTitle>{expense ? 'Verifică și modifică cheltuiala' : 'Adaugă cheltuială'}</DialogTitle>
    <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="info">{notice}</Alert>}
      {loading && <Stack direction="row" spacing={2}><CircularProgress size={24} /><Typography>Citim documentul și propunem categoria…</Typography></Stack>}
      {reading && <Alert severity="info">Documentul se citește în fundal. Poți completa formularul; datele scrise de tine vor fi păstrate.</Alert>}
      {!draft && <>
        <Typography>Încarcă bonul sau factura. Citim datele și propunem categoria; regulile PFA-ului stabilesc deductibilitatea.</Typography>
        <input ref={input} type="file" hidden accept="image/*,application/pdf" onChange={(e) => { const file = e.target.files?.[0]; if (file) void form.upload(file); e.target.value = '' }} />
        <Button variant="contained" disabled={loading || !pfaRegistrationId} onClick={() => input.current?.click()}>Alege document</Button>
      </>}
      {draft && !loading && <>
        <Button onClick={() => openDocument(draft.documentId, draft.originalFileName)}>Deschide documentul</Button>
        <TextField label="Furnizor" value={fields.supplier[0]} onChange={(e) => fields.supplier[1](e.target.value)} />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField fullWidth label="Data documentului" type="date" value={fields.date[0]} onChange={(e) => fields.date[1](e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField fullWidth label="Număr document" value={fields.number[0]} onChange={(e) => fields.number[1](e.target.value)} />
        </Stack>
        <TextField label="Tip document" value={fields.documentType[0]} onChange={(e) => fields.documentType[1](e.target.value)} />
        <TextField select label="Categorie contabilă" value={fields.category[0]} onChange={(e) => fields.category[1](e.target.value)}>
          <MenuItem value="">Alege categoria</MenuItem>
          {suggestion?.categories.map((item) => <MenuItem key={item.category} value={item.category}>{item.label}</MenuItem>)}
        </TextField>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField fullWidth label="Total plătit / de plată (lei)" value={fields.amount[0]} onChange={(e) => fields.amount[1](e.target.value)} />
          <TextField fullWidth label="TVA înscris pe document (lei)" value={fields.vat[0]} onChange={(e) => fields.vat[1](e.target.value)} />
        </Stack>
        <TextField label="Articole personale, nedeductibile (lei)" value={fields.personal[0]} onChange={(e) => fields.personal[1](e.target.value)} helperText="Cafeaua, alimentele și alte cumpărături personale nu se includ în combustibil." />
        {chosen && <Alert severity="info">Deductibilitate propusă: {chosen.percent == null ? 'necesită verificare / amortizare' : `${chosen.percent}% din partea pentru activitate`}. Se recalculează la data plății după regulile PFA-ului.</Alert>}
        {suggestion?.currency && suggestion.currency !== 'RON' && <Alert severity="warning">Document în valută: plata necesită conversie și verificare contabilă.</Alert>}
        <TextField select label="Cum a fost plătită?" value={payment} onChange={(e) => form.setPayment(e.target.value as ExpensePayment)}>
          <MenuItem value="">Alege situația plății</MenuItem><MenuItem value="Cash">Numerar</MenuItem>
          <MenuItem value="Bank">Card / transfer bancar din OpenBanking</MenuItem><MenuItem value="Unpaid">Factură încă neplătită</MenuItem>
        </TextField>
        {payment === 'Bank' && <>
          <Button disabled={saving || loading} onClick={() => void form.refreshPayments()}>Actualizează plățile și facturile ANAF</Button>
          <TextField select label="Plata din bancă" value={bankId} onChange={(e) => form.pickBankPayment(e.target.value)}>
            <MenuItem value="">Selectează tranzacția existentă</MenuItem>
            {suggestion?.payments.map((item) => <MenuItem key={item.id} value={item.id}>{item.date} · {item.amount} lei · {item.description}</MenuItem>)}
          </TextField>
          {!suggestion?.payments.length && <Alert severity="info">Nu există o plată disponibilă cu suma documentului. Sincronizează banca sau verifică suma; documentul rămâne salvat pentru verificare.</Alert>}
        </>}
        {payment && payment !== 'Unpaid' && <TextField label="Data plății" type="date" value={fields.paidOn[0]} disabled={payment === 'Bank'} onChange={(e) => fields.paidOn[1](e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />}
        {payment === 'Unpaid' && <Alert severity="info">Factura rămâne în lista de documente. În RJIP și REF intră după înregistrarea plății.</Alert>}
        {suggestion?.ledgerEntryId && <TextField required label="Motivul corecției" value={fields.reason[0]} onChange={(e) => fields.reason[1](e.target.value)} />}
      </>}
    </Stack></DialogContent>
    <DialogActions><Button disabled={saving} onClick={onClose}>Închide</Button><Button variant="contained" disabled={!canSave} onClick={() => void form.save()}>{saving ? 'Se salvează…' : approveDocument ? 'Aprobă cheltuiala și plata' : 'Confirmă cheltuiala și plata'}</Button></DialogActions>
  </Dialog>
}
