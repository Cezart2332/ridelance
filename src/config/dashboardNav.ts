/**
 * Acțiunile rapide ale dashboardurilor: parametrul prin care meniul „+” îi spune paginii ce să
 * deschidă. `?actiune=cheltuiala` deschide dialogul de cheltuială, `?actiune=inchiriere` pe cel de
 * închiriere. Pagina își derivă dialogul din adresă (vezi `useQuickActionIntent`), deci aceeași
 * acțiune merge și dintr-un link.
 */
export const QUICK_ACTION_PARAM = 'actiune'

export type QuickActionIntent =
  | 'cheltuiala'
  | 'asistenta'
  | 'anunt'
  | 'contract'
  | 'inchiriere'
  | 'document'
  | 'raport-z'
  | 'incasare'
  | 'service'
  | 'factura'

export const withIntent = (path: string, intent: QuickActionIntent): string => `${path}?${QUICK_ACTION_PARAM}=${intent}`
