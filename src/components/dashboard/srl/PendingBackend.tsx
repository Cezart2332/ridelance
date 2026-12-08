import { useCallback, type ReactNode } from 'react'

import { ToastProvider, useToast } from '../pfa-ui'
import { PendingBackendContext } from './pendingBackendContext'

/**
 * Confirmarea că o acțiune a fost înregistrată, dar nu s-a întâmplat încă nimic.
 *
 * Un buton dezactivat nu poate fi testat, iar unul care nu face nimic la click se citește ca bug.
 * Un mesaj explicit spune adevărul. Dispare odată cu ultimul apel fără backend.
 */
function PendingBackendBridge({ children }: { children: ReactNode }) {
  const toast = useToast()
  const notify = useCallback(
    (action?: string) => {
      toast(action ? `${action} — disponibil după conectarea backendului.` : 'Disponibil după conectarea backendului.')
    },
    [toast],
  )
  return <PendingBackendContext.Provider value={notify}>{children}</PendingBackendContext.Provider>
}

export function PendingBackendProvider({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <PendingBackendBridge>{children}</PendingBackendBridge>
    </ToastProvider>
  )
}
