import { total, type Income } from './data/fleet'
import { useWorkspace, walletBalance } from './data/workspace'

/** Soldul din plăți online. Garanția unui contract încheiat s-a întors la client, deci iese din el. */
export function useBalance(income: Income[]): number {
  const { withdrawals } = useWorkspace()
  const card = income.filter((entry) => entry.method === 'Card')
  const returned = card.filter((entry) => entry.kind === 'deposit' && entry.rental.status === 'completed')
  return walletBalance(card, total(returned), withdrawals)
}
