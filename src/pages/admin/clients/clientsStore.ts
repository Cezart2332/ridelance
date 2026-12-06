import { createContext, useCallback, useContext, useEffect, useState } from 'react'

import { useAutoRefresh } from '../../../hooks/useAutoRefresh'
import { pfaService } from '../../../services/pfa.service'
import { normalizeClient, type ClientSummary, type RawClientSummary } from './clientModel'

/** Cât de des se reîmprospătează lista: clienții încarcă acte cât adminul se uită. */
const AUTO_REFRESH_MS = 10_000

export interface ClientsState {
  clients: ClientSummary[]
  loaded: boolean
  error: string | null
  reload: () => Promise<void>
  /** Schimbă un client local, până vine lista nouă (după aprobare, de exemplu). */
  patch: (id: string, change: Partial<ClientSummary>) => void
}

/**
 * Lista de clienți, încărcată o singură dată pentru tot adminul: lista „Clienți”, fișa clientului,
 * mesajele și numărul din meniu citesc aceleași rânduri.
 */
export function useClientsState(active: boolean): ClientsState {
  const [clients, setClients] = useState<ClientSummary[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(
    () =>
      pfaService
        .getAll()
        .then(
          (data) => {
            const items: RawClientSummary[] = data?.items ?? data ?? []
            setClients(items.map(normalizeClient))
            setError(null)
          },
          () => setError('Nu am putut încărca clienții.'),
        )
        .finally(() => setLoaded(true)),
    [],
  )

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoRefresh(reload, AUTO_REFRESH_MS, active)

  const patch = useCallback((id: string, change: Partial<ClientSummary>) => {
    setClients((current) => current.map((client) => (client.id === id ? { ...client, ...change } : client)))
  }, [])

  return { clients, loaded, error, reload, patch }
}

export const ClientsContext = createContext<ClientsState | null>(null)

export function useClients(): ClientsState {
  const value = useContext(ClientsContext)
  if (!value) throw new Error('useClients în afara adminului.')
  return value
}
