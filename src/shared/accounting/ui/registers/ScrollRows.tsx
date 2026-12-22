import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { LuChevronDown } from 'react-icons/lu'

/** Rânduri într-o listă cu înălțime fixă: bara de derulare se vede, iar jos scrie câte mai sunt. */
export function ScrollRows({ count, children }: { count: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(0)

  const measure = useCallback(() => {
    const element = box.current
    if (!element) return
    const bottom = element.getBoundingClientRect().bottom
    // Un rând tăiat la jumătate se numără și el.
    const below = [...element.querySelectorAll('tr')].filter((row) => row.getBoundingClientRect().bottom > bottom + 8).length
    setHidden(element.scrollTop + element.clientHeight >= element.scrollHeight - 8 ? 0 : below)
  }, [])

  useEffect(() => {
    measure()
    const observer = new ResizeObserver(measure)
    if (box.current) observer.observe(box.current)
    return () => observer.disconnect()
  }, [measure, count])

  return (
    <div className="ac-more">
      <div className="ac-drill" ref={box} onScroll={measure}>
        {children}
      </div>
      {hidden > 0 && (
        <div className="ac-more__fade">
          <button type="button" className="ac-more__btn" onClick={() => box.current?.scrollBy({ top: box.current.clientHeight * 0.8, behavior: 'smooth' })}>
            Încă {hidden}
            <LuChevronDown aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
