import { useSyncExternalStore } from 'react'

import { dayKey } from './sampleData'

/**
 * Modulele care au interfață, dar nu au încă server: soldul din plăți online, facturile emise, SPV,
 * cheltuielile firmei, echipa. Trăiesc doar în modul „Date exemplu”, în memorie, până la reîncărcare.
 *
 * Tipurile sunt forma pe care o va întoarce serverul; când endpointurile apar, se schimbă doar sursa.
 */

export type InvoiceState = 'draft' | 'issued'
export type SpvState = 'none' | 'processing' | 'accepted' | 'rejected'

export interface InvoiceLine {
  name: string
  quantity: number
  unitPrice: number
  vatRate: number
}

export interface Invoice {
  id: string
  number: string | null
  state: InvoiceState
  client: string
  cui: string
  address: string
  email: string
  day: string
  dueDay: string
  lines: InvoiceLine[]
  paid: boolean
  emailed: boolean
  spv: SpvState
  spvMessage: string | null
}

export interface ReceivedInvoice {
  id: string
  supplier: string
  number: string
  day: string
  amount: number
  /** Trecută deja în cheltuieli. */
  taken: boolean
}

export type ExpenseMethod = 'Card' | 'Virament' | 'Numerar' | 'Neachitată'
export const EXPENSE_METHODS: readonly ExpenseMethod[] = ['Card', 'Virament', 'Numerar', 'Neachitată']
export const EXPENSE_KINDS = ['Administrativ', 'Consumabile', 'Asigurări', 'Reparații', 'Leasing', 'Energie'] as const

export interface Expense {
  id: string
  day: string
  supplier: string
  reference: string
  kind: string
  /** `null` = a firmei, nu a unei mașini. */
  carId: string | null
  amount: number
  method: ExpenseMethod
}

export interface Withdrawal {
  id: string
  day: string
  amount: number
}

export interface PaymentTerms {
  online: boolean
  cash: boolean
  cycle: 'weekly' | 'monthly'
  /** 1–7 pentru săptămânal (luni = 1), 1–28 pentru lunar. */
  day: number
  deposit: number
}

export type ActivationState = 'inactive' | 'review' | 'active'

export interface TeamMember {
  id: string
  name: string
  email: string
  role: string
}
export const TEAM_ROLES = ['Administrator', 'Operator flotă', 'Financiar', 'Vizualizare'] as const

export interface Workspace {
  activation: ActivationState
  terms: PaymentTerms
  /** Condițiile proprii ale unei mașini. Lipsă = cele ale firmei. */
  carTerms: Record<string, PaymentTerms>
  withdrawals: Withdrawal[]
  invoices: Invoice[]
  series: string
  nextNumber: number
  received: ReceivedInvoice[]
  spvConnected: boolean
  expenses: Expense[]
  team: TeamMember[]
}

export const newId = () => `ws-${Math.random().toString(36).slice(2, 10)}`

const invoice = (id: string, number: number, client: string, cui: string, city: string, email: string, offset: number, amount: number, state: Partial<Invoice>): Invoice => ({
  id, number: `TG-${String(number).padStart(4, '0')}`, state: 'issued', client, cui, address: city, email, day: dayKey(offset), dueDay: dayKey(offset + 7),
  lines: [{ name: 'Chirie auto, 7 zile', quantity: 1, unitPrice: amount, vatRate: 0 }], paid: true, emailed: true, spv: 'accepted', spvMessage: null, ...state,
})

let state: Workspace = {
  activation: 'active',
  terms: { online: true, cash: true, cycle: 'weekly', day: 1, deposit: 1000 },
  carTerms: { 'ex-y': { online: true, cash: false, cycle: 'weekly', day: 1, deposit: 1500 } },
  withdrawals: [
    { id: 'w3', day: dayKey(-9), amount: 6000 },
    { id: 'w2', day: dayKey(-37), amount: 12000 },
    { id: 'w1', day: dayKey(-68), amount: 14500 },
  ],
  series: 'TG',
  nextNumber: 106,
  spvConnected: true,
  invoices: [
    { ...invoice('b6', 0, 'Andrei Marin PFA', '00000212', 'București', 'andrei@exemplu.ro', 0, 650, { state: 'draft', paid: false, emailed: false, spv: 'none' }), number: null },
    invoice('b5', 105, 'Nord Mobilitate SRL', 'RO00000210', 'București', 'nord@exemplu.ro', -2, 1500, { spv: 'processing' }),
    invoice('b4', 104, 'Urban Drive PFA', '00000211', 'Ilfov', 'urban@exemplu.ro', -8, 900, { paid: false, spv: 'none', emailed: false }),
    invoice('b3', 103, 'Nord Mobilitate SRL', 'RO00000210', 'București', 'nord@exemplu.ro', -9, 1500, {}),
    invoice('b2', 102, 'Andrei Marin PFA', '00000212', 'București', 'andrei@exemplu.ro', -11, 650, { spv: 'rejected', spvMessage: 'CUI beneficiar invalid' }),
    invoice('b1', 101, 'Nord Mobilitate SRL', 'RO00000210', 'București', 'nord@exemplu.ro', -16, 1500, {}),
  ],
  received: [
    { id: 'r1', supplier: 'Atelier București SRL', number: 'AT-225', day: dayKey(-3), amount: 320, taken: false },
    { id: 'r2', supplier: 'Asigurări Demo SA', number: 'AD-1180', day: dayKey(-12), amount: 1240, taken: true },
  ],
  expenses: [
    { id: 'e1', day: dayKey(-5), supplier: 'Atelier București SRL', reference: 'AD-105', kind: 'Consumabile', carId: 'ex-m3', amount: 125, method: 'Card' },
    { id: 'e2', day: dayKey(-12), supplier: 'Asigurări Demo SA', reference: 'AD-1180', kind: 'Asigurări', carId: 'ex-logan', amount: 1240, method: 'Virament' },
    { id: 'e3', day: dayKey(-19), supplier: 'Birou Contabil Demo', reference: 'BC-77', kind: 'Administrativ', carId: null, amount: 450, method: 'Virament' },
    { id: 'e4', day: dayKey(-34), supplier: 'Energie Demo SA', reference: 'EN-5521', kind: 'Energie', carId: 'ex-y', amount: 386, method: 'Card' },
    { id: 'e5', day: dayKey(-49), supplier: 'Birou Contabil Demo', reference: 'BC-71', kind: 'Administrativ', carId: null, amount: 450, method: 'Virament' },
  ],
  team: [
    { id: 't1', name: 'Victor Ionescu', email: 'victor@exemplu.ro', role: 'Administrator' },
    { id: 't2', name: 'Elena Dobre', email: 'elena@exemplu.ro', role: 'Operator flotă' },
  ],
}

const listeners = new Set<() => void>()

export function updateWorkspace(change: (current: Workspace) => Partial<Workspace>): void {
  state = { ...state, ...change(state) }
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

/** Doar pentru paginile deschise în modul exemplu; pe contul real modulele astea n-au date. */
export const useWorkspace = (): Workspace => useSyncExternalStore(subscribe, () => state)

/* ── Calcule ─────────────────────────────────────────────────────────────── */

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

export const lineNet = (line: InvoiceLine) => cents(line.quantity * line.unitPrice)
export const lineVat = (line: InvoiceLine) => cents((lineNet(line) * line.vatRate) / 100)
export const invoiceNet = (lines: InvoiceLine[]) => cents(lines.reduce((sum, line) => sum + lineNet(line), 0))
export const invoiceTotal = (lines: InvoiceLine[]) => cents(lines.reduce((sum, line) => sum + lineNet(line) + lineVat(line), 0))

/** Comisionul procesatorului: 1,5% + 1 leu pe plată cu cardul. */
export const cardFee = (amount: number) => cents(amount * 0.015 + 1)

/** Soldul contului de plăți: ce a intrat cu cardul, minus procesarea, garanțiile restituite și retragerile. */
export function walletBalance(cardPayments: readonly { amount: number }[], returnedDeposits: number, withdrawals: readonly Withdrawal[]): number {
  const received = cardPayments.reduce((sum, payment) => sum + payment.amount - cardFee(payment.amount), 0)
  return cents(received - returnedDeposits - withdrawals.reduce((sum, entry) => sum + entry.amount, 0))
}
