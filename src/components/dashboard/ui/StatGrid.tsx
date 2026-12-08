import type { CSSProperties, ReactNode } from 'react'

export interface StatGridProps {
  children: ReactNode
  /** Coloane pe ecranele mari. */
  columns?: number
  /** Coloane pe telefon. Implicit două: câte una pe rând, cifrele umpleau primul ecran. */
  mobileColumns?: number
}

/**
 * Grila cartonașelor cu cifre (`StatCard`). Pe telefon stau două pe rând și compacte, ca pagina
 * să ajungă repede la ce se poate face pe ea.
 */
export function StatGrid({ children, columns = 4, mobileColumns = 2 }: StatGridProps) {
  const vars = {
    '--cols-xs': mobileColumns,
    '--cols-md': Math.min(columns, 3),
    '--cols-lg': columns,
  } as CSSProperties
  return (
    <div className="p-d-stats" style={vars}>
      {children}
    </div>
  )
}

export default StatGrid
