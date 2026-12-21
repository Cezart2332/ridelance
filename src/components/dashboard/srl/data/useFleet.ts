import { useCallback, useEffect, useState } from 'react'

import { carsService, type Car } from '../../../../services/cars.service'
import { maintenanceService, type MaintenanceEntry } from '../../../../services/maintenance.service'
import { rentalPaymentsService } from '../../../../services/payments.service'
import { rentalsService, type Rental, type Tenant } from '../../../../services/rentals.service'
import { srlHomeService, type SrlHome } from '../../../../services/srlHome.service'
import { dayOf, toIncome, type Income } from './fleet'

/**
 * Flota, încărcată o dată și împărțită de toate paginile SRL. Fiecare pagină reîmprospătează la
 * deschidere, dar pornește de la ce s-a citit deja: între pagini nu mai apare schelet.
 */
export interface Fleet {
  cars: Car[]
  rentals: Rental[]
  tenants: Tenant[]
  maintenance: MaintenanceEntry[]
  /** Plățile înregistrate pe toate închirierile, cele mai noi primele. */
  income: Income[]
}

let cached: Fleet | null = null
let cachedHome: SrlHome | null = null
const listeners = new Set<() => void>()

/** La deconectare: următorul cont nu trebuie să vadă, nici o clipă, flota celui dinainte. */
export function clearFleetCache(): void {
  cached = null
  cachedHome = null
}

/** Câte închirieri își cer plățile deodată. Serverul nu are încă o listă la nivel de flotă. */
const PARALLEL = 6

async function loadIncome(rentals: Rental[]): Promise<Income[]> {
  const queue = rentals.filter((rental) => rental.status !== 'draft')
  const result: Income[] = []
  const worker = async () => {
    for (let rental = queue.shift(); rental; rental = queue.shift()) {
      const { payments } = await rentalPaymentsService.get(rental.id)
      result.push(...toIncome(rental, payments ?? []))
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return result.sort((a, b) => b.day.localeCompare(a.day) || b.amount - a.amount)
}

async function loadFleet(): Promise<Fleet> {
  const [cars, overview, tenants, maintenance] = await Promise.all([
    carsService.getMyCars(),
    rentalsService.getOverview(),
    // Fără lista de chiriași rămân cei din contracte.
    rentalsService.getTenants().catch(() => [] as Tenant[]),
    maintenanceService.getOverview(),
  ])
  return { cars, rentals: overview.rentals, tenants, maintenance: maintenance.entries, income: await loadIncome(overview.rentals) }
}

export interface FleetState {
  data: Fleet | null
  loading: boolean
  error: string | null
  reload: () => void
  /** Ziua de azi, citită o singură dată: două citiri ar putea încadra aceeași plată diferit. */
  today: string
}

export function useFleet(): FleetState {
  const [data, setData] = useState<Fleet | null>(cached)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(0)
  const [today] = useState(() => dayOf(new Date()))
  const reload = useCallback(() => setToken((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    loadFleet()
      .then((fleet) => {
        cached = fleet
        if (cancelled) return
        setData(fleet)
        setError(null)
        // La o reîncărcare cerută (o plată nouă, un service) se pot fi schimbat și alertele.
        if (token > 0) listeners.forEach((notify) => notify())
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca datele flotei.')
      })
    return () => {
      cancelled = true
    }
  }, [token])

  return { data, loading: !data && !error, error, reload, today }
}

/** Sumarul de pe server: alertele și cota de anunțuri. Îl citesc antetul, Acasă și Alertele. */
export function useSrlHome(): { data: SrlHome | null; error: string | null; reload: () => void } {
  const [data, setData] = useState<SrlHome | null>(cachedHome)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState(0)
  const reload = useCallback(() => setToken((value) => value + 1), [])

  useEffect(() => {
    let cancelled = false
    srlHomeService
      .get()
      .then((home) => {
        cachedHome = home
        if (cancelled) return
        setData(home)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('Nu am putut încărca situația flotei.')
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    listeners.add(reload)
    return () => {
      listeners.delete(reload)
    }
  }, [reload])

  return { data, error, reload }
}
