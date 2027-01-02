import { useEffect, useEffectEvent, type RefObject } from 'react'

import { IS_PRERENDER } from '../../seo/prerenderMode'

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Leagă o valoare de poziția la scroll a unui element.
 *
 * Scrollul rămâne cel al browserului: nu se interceptează nimic. Doar valoarea desenată vine lin din
 * urmă, ca mișcarea să nu sară la fiecare treaptă a rotiței. Se desenează numai cât se schimbă ceva.
 *
 * `measure` întoarce ținta; `paint` scrie direct în DOM (variabile CSS, transform), fără re-randare.
 */
export function useScrollValue(
  ref: RefObject<HTMLElement | null>,
  measure: (rect: DOMRect, viewport: number) => number,
  paint: (value: number) => void,
  { smoothing = 110, enabled = true }: { smoothing?: number; enabled?: boolean } = {},
) {
  const onMeasure = useEffectEvent(measure)
  const onPaint = useEffectEvent(paint)

  useEffect(() => {
    const element = ref.current
    // În pagina salvată la build rămân valorile din CSS: starea finală, lizibilă și fără JavaScript.
    if (!element || !enabled || IS_PRERENDER) return
    const reduced = prefersReducedMotion()

    let frame = 0
    let last = 0
    let current = onMeasure(element.getBoundingClientRect(), window.innerHeight)
    onPaint(current)

    const tick = (now: number) => {
      const target = onMeasure(element.getBoundingClientRect(), window.innerHeight)
      const elapsed = last ? Math.min(now - last, 64) : 16
      last = now
      const next = reduced ? target : current + (target - current) * (1 - Math.exp(-elapsed / smoothing))
      const settled = Math.abs(target - next) < 0.0005
      const value = settled ? target : next
      if (value !== current) {
        current = value
        onPaint(value)
      }
      if (settled) {
        frame = 0
        last = 0
      } else {
        frame = requestAnimationFrame(tick)
      }
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    const observer = new ResizeObserver(wake)
    observer.observe(element)
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('resize', wake)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', wake)
    }
  }, [ref, enabled, smoothing])
}

/**
 * Intrările discrete: ce e marcat cu `data-reveal` și stă sub marginea ecranului urcă la locul lui
 * când ajunge în vedere, o singură dată. Ce se vede deja nu se ascunde niciodată.
 */
export function useReveals(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current
    if (!root || IS_PRERENDER || prefersReducedMotion()) return

    const waiting = [...root.querySelectorAll<HTMLElement>('[data-reveal]')].filter(
      (node) => node.getBoundingClientRect().top > window.innerHeight * 0.92,
    )
    waiting.forEach((node) => node.setAttribute('data-wait', ''))

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // Și ce a rămas deasupra (un salt la ancoră) se arată: nu mai are cum să intre de jos.
          if (!entry.isIntersecting && entry.boundingClientRect.top > 0) continue
          entry.target.removeAttribute('data-wait')
          observer.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    waiting.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [ref])
}
