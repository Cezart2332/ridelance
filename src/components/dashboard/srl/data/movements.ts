import type { Income } from './fleet'
import type { Withdrawal } from './workspace'

/** O mișcare de bani: o plată înregistrată pe un contract sau o retragere din soldul online. */
export type Movement = { id: string; day: string; amount: number } & ({ type: 'income'; income: Income } | { type: 'withdrawal' })

export const movementsOf = (income: Income[], withdrawals: Withdrawal[] = []): Movement[] =>
  [
    ...income.map((entry): Movement => ({ id: entry.id, day: entry.day, amount: entry.amount, type: 'income', income: entry })),
    ...withdrawals.map((entry): Movement => ({ id: entry.id, day: entry.day, amount: -entry.amount, type: 'withdrawal' })),
  ].sort((a, b) => b.day.localeCompare(a.day))

export const movementLabel = (movement: Movement) => (movement.type === 'withdrawal' ? 'Retragere' : movement.income.kind === 'deposit' ? 'Garanție' : 'Chirie')
