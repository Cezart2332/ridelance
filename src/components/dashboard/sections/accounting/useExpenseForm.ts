import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

import { expenseService, type DeductibleExpense, type ExpenseSuggestion } from '../../../../services/expense.service'
import { getErrorMessage } from '../../../../utils/errorHandler'

export type ExpensePayment = '' | 'Cash' | 'Bank' | 'Unpaid'

/** Plata deja înregistrată căreia documentul îi devine justificativ. */
export interface PaymentToLink {
  id: string
  date: string
  /** În valoare absolută. */
  amount: number
  bank: boolean
  label: string
}

type Setter = Dispatch<SetStateAction<string>>

/**
 * Starea și regulile formularului de cheltuială, comune pentru PFA (kit-ul nou)
 * și pentru contabil (MUI): încărcare, citire OCR, clasificare, plată, salvare.
 */
export function useExpenseForm({ pfaRegistrationId, expense, approveDocument = false, linkTo, onSaved, onClose }: {
  pfaRegistrationId: string | null
  expense?: DeductibleExpense
  approveDocument?: boolean
  linkTo?: PaymentToLink
  onSaved: (expense: DeductibleExpense) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<DeductibleExpense | null>(expense ?? null)
  const [suggestion, setSuggestion] = useState<ExpenseSuggestion | null>(null)
  const [loading, setLoading] = useState(Boolean(expense))
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [supplier, setSupplier] = useState(expense?.supplierName ?? '')
  const [date, setDate] = useState(expense?.expenseDate ?? '')
  const [amount, setAmount] = useState(expense?.amountRon?.toString() ?? '')
  const [vat, setVat] = useState(expense?.vatAmount?.toString() ?? '')
  const [category, setCategory] = useState('')
  const [documentType, setDocumentType] = useState(expense?.documentTypeLabel ?? '')
  const [number, setNumber] = useState('')
  const [personal, setPersonal] = useState('0')
  const [payment, setPaymentState] = useState<ExpensePayment>('')
  const [paidOn, setPaidOn] = useState('')
  const [bankId, setBankId] = useState('')
  const [reason, setReason] = useState('')
  const [misread, setMisread] = useState(false)
  const alive = useRef(true)
  // Ce a scris omul; citirea documentului nu-l mai suprascrie. Un Set stabil, mutat pe loc.
  const [touched] = useState(() => new Set<string>())
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const edit = (key: string, setter: Setter) => (value: string) => {
    touched.add(key)
    setter(value)
  }

  function apply(read: ExpenseSuggestion, preserve = false) {
    setSuggestion(read)
    const put = (key: string, setter: Setter, value: string) => {
      if (!preserve || !touched.has(key)) setter(value)
    }
    put('supplier', setSupplier, read.supplierName ?? '')
    put('date', setDate, read.date ?? '')
    put('amount', setAmount, read.total?.toString() ?? '')
    put('vat', setVat, read.vat?.toString() ?? '')
    put('category', setCategory, read.category ?? '')
    put('type', setDocumentType, read.documentType ?? '')
    put('number', setNumber, read.number ?? '')
    put('personal', setPersonal, read.personalAmount.toString())
    if (!preserve || !touched.has('payment')) setPaymentState(read.paymentMethod === 'Cash' || read.paymentMethod === 'Bank' ? read.paymentMethod : '')
    put('paidOn', setPaidOn, read.paymentDate ?? read.date ?? '')
    put('bankId', setBankId, read.paymentMethod === 'Bank' ? read.ledgerEntryId ?? '' : '')
    if (linkTo) {
      // Plata e aleasă deja; de pe ea vin și data, și suma pe care documentul nu le-a dat.
      setPaymentState(linkTo.bank ? 'Bank' : 'Cash')
      setPaidOn(linkTo.date)
      setBankId(linkTo.id)
      if (!read.date) put('date', setDate, linkTo.date)
      if (read.total === null) put('amount', setAmount, linkTo.amount.toString())
    }
  }

  useEffect(() => {
    if (!expense || !pfaRegistrationId) return undefined
    let cancelled = false
    expenseService
      .getSuggestion(pfaRegistrationId, expense.id)
      .then((read) => {
        if (!cancelled) apply(read)
      })
      .catch((cause) => {
        if (!cancelled) setError(getErrorMessage(cause, 'Nu am putut încărca datele cheltuielii.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // `apply` citește doar setteri și Set-ul stabil `touched`; încărcarea se reia doar la altă cheltuială.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expense, pfaRegistrationId])

  async function upload(file: File) {
    if (!pfaRegistrationId) return
    setLoading(true)
    setError(null)
    try {
      const now = new Date()
      const created = await expenseService.createForPfa(pfaRegistrationId, {
        catalogCategory: 'Nedefinit',
        itemName: file.name,
        deductibleLabel: 'De clasificat',
        year: now.getFullYear(),
        month: now.getMonth() + 1,
        file,
      })
      if (!alive.current) return
      setDraft(created)
      let read = await expenseService.getSuggestion(pfaRegistrationId, created.id)
      if (!alive.current) return
      apply(read, true)
      setLoading(false)
      setReading(!read.ready)
      for (let attempt = 0; !read.ready && attempt < 12 && alive.current; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        if (!alive.current) return
        read = await expenseService.getSuggestion(pfaRegistrationId, created.id)
      }
      if (!alive.current) return
      apply(read, true)
      if (!read.isNote && (!read.ready || !read.category)) setNotice('Verifică datele citite. Completează manual câmpurile pe care nu le-am putut identifica.')
    } catch (cause) {
      if (alive.current) setError(getErrorMessage(cause, 'Încărcarea sau citirea documentului a eșuat.'))
    } finally {
      if (alive.current) {
        setLoading(false)
        setReading(false)
      }
    }
  }

  async function refreshPayments() {
    if (!pfaRegistrationId || !draft) return
    setSaving(true)
    setError(null)
    try {
      const notes = await expenseService.syncSources(pfaRegistrationId)
      const read = await expenseService.getSuggestion(pfaRegistrationId, draft.id, numeric(amount))
      setSuggestion(read)
      setNotice(notes.join(' '))
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nu am putut actualiza plățile și facturile.'))
    } finally {
      setSaving(false)
    }
  }

  const chosen = suggestion?.categories.find((item) => item.category === category)
  const canSave =
    Boolean(
      draft &&
        suggestion &&
        category &&
        date &&
        amount.trim() &&
        payment &&
        (payment === 'Unpaid' || (paidOn && (payment !== 'Bank' || bankId))) &&
        (!suggestion.ledgerEntryId || reason.trim()),
    ) &&
    !loading &&
    !saving &&
    !(suggestion?.isNote && !misread)

  async function save() {
    if (!pfaRegistrationId || !draft || !chosen || !canSave || !payment) return
    const total = numeric(amount)
    const privatePart = numeric(personal)
    const tax = vat.trim() ? numeric(vat) : null
    if (
      !Number.isFinite(total) ||
      total <= 0 ||
      !Number.isFinite(privatePart) ||
      privatePart < 0 ||
      privatePart > total ||
      (tax !== null && (!Number.isFinite(tax) || tax < 0 || tax > total))
    ) {
      setError('Verifică suma totală, TVA-ul și partea personală.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const [year, month] = date.split('-').map(Number)
      const saved = await expenseService.updateForPfa(pfaRegistrationId, draft.id, {
        catalogCategory: category,
        itemName: chosen.label,
        deductibleLabel: 'Calculat din regulile PFA',
        amountRon: total,
        year,
        month,
        expenseDate: date,
        supplierName: supplier || null,
        vatAmount: tax,
        documentTypeLabel: documentType || null,
        confirm: true,
        paymentMethod: payment,
        paymentDate: payment === 'Unpaid' ? null : paidOn,
        ledgerEntryId: linkTo?.id ?? (payment === 'Bank' ? bankId : null),
        accountingCategory: category,
        personalAmount: privatePart,
        documentNumber: number || null,
        reason: reason || undefined,
        approveDocument,
      })
      onSaved(saved)
      onClose()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Cheltuiala nu a putut fi confirmată.'))
    } finally {
      setSaving(false)
    }
  }

  const isNote = Boolean(suggestion?.isNote) && !misread

  /** Citit greșit ca notă: devine un document obișnuit, cu formularul lui. */
  const notANote = () => {
    setMisread(true)
    edit('type', setDocumentType)('Bon fiscal')
  }

  async function linkNote(receiptDocumentId: string | null) {
    if (!pfaRegistrationId || !draft) return
    setSaving(true)
    setError(null)
    try {
      await expenseService.linkNote(pfaRegistrationId, draft.id, receiptDocumentId)
      onSaved(draft)
      onClose()
    } catch (cause) {
      setError(getErrorMessage(cause, 'Nota nu a putut fi legată de bon.'))
    } finally {
      setSaving(false)
    }
  }

  const setPayment = (value: ExpensePayment) => {
    touched.add('payment')
    setPaymentState(value)
    edit('bankId', setBankId)('')
  }

  const pickBankPayment = (id: string) => {
    const item = suggestion?.payments.find((p) => p.id === id)
    edit('bankId', setBankId)(id)
    if (item) edit('paidOn', setPaidOn)(item.date)
  }

  return {
    draft,
    suggestion,
    chosen,
    loading,
    reading,
    saving,
    error,
    notice,
    canSave,
    approveDocument,
    fields: {
      supplier: [supplier, edit('supplier', setSupplier)] as const,
      date: [date, edit('date', setDate)] as const,
      number: [number, edit('number', setNumber)] as const,
      documentType: [documentType, edit('type', setDocumentType)] as const,
      category: [category, edit('category', setCategory)] as const,
      amount: [amount, edit('amount', setAmount)] as const,
      vat: [vat, edit('vat', setVat)] as const,
      personal: [personal, edit('personal', setPersonal)] as const,
      paidOn: [paidOn, edit('paidOn', setPaidOn)] as const,
      reason: [reason, setReason] as const,
    },
    payment,
    setPayment,
    bankId,
    pickBankPayment,
    upload,
    refreshPayments,
    save,
    isNote,
    notANote,
    linkNote,
  }
}

function numeric(value: string): number {
  return Number(value.trim().replace(',', '.'))
}
