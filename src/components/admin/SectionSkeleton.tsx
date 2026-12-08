import { Skeleton } from '../dashboard/pfa-ui'

/**
 * Ocupă exact înălțimea conținutului final, ca layout-ul să nu sară când sosesc datele
 * (CLS 0). Nu folosim un spinner centrat pe toată pagina — nu spune ce se încarcă.
 */
export function SectionSkeleton({ rows = 3, rowHeight = 44 }: { rows?: number; rowHeight?: number }) {
  return (
    <div className="p-asec__skel">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} h={rowHeight} r={8} />
      ))}
    </div>
  )
}
