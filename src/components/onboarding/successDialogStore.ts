import { useSyncExternalStore } from 'react'

/**
 * Pop-up-ul de după o acțiune reușită din onboarding („Am primit documentele”).
 *
 * Stă în afara React-ului: după acțiune starea se reîncarcă, iar ecranul acțiunii, rularea pașilor
 * și chiar pagina se pot remonta. Ținut în oricare dintre ele, pop-up-ul dispărea singur, uneori
 * înainte să poată fi citit. Gazda lui (`SuccessDialogHost`) stă în cadrul comun al onboardingului.
 */
export interface SuccessDialog {
  title: string
  message: string
}

let current: SuccessDialog | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function openSuccessDialog(dialog: SuccessDialog) {
  current = dialog
  emit()
}

export function closeSuccessDialog() {
  current = null
  emit()
}

export function useSuccessDialog(): SuccessDialog | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
