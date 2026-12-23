import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/**
 * Pagina la lățimea ei adevărată, micșorată cât să încapă în locul dat. Fără asta, pânza de 900px ar
 * arăta aranjamentul de tabletă și omul ar alege un template după altceva decât vede vizitatorul.
 */
export function ScaledSite({ width, children, className }: { width: number; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => setScale(Math.min(1, element.clientWidth / width))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [width])

  return (
    <div ref={box} className={className}>
      {scale > 0 && (
        <div className="p-sb-scaled" style={{ width, zoom: scale, '--sb-scale': scale } as CSSProperties}>
          {children}
        </div>
      )}
    </div>
  )
}
