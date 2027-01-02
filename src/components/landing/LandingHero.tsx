import { useEffect, useRef, useState } from 'react'
import { LuArrowRight } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { PFA_PLANS } from '../../data/plans'
import { IS_PRERENDER } from '../../seo/prerenderMode'
import { Title } from '../site/Title'
import { prefersReducedMotion, useScrollValue } from '../site/scroll'

import offWide1280 from '../../assets/landing/erou-stins-lat-1280.webp'
import offWide1920 from '../../assets/landing/erou-stins-lat-1920.webp'
import offWide2560 from '../../assets/landing/erou-stins-lat-2560.webp'
import offTall640 from '../../assets/landing/erou-stins-inalt-640.webp'
import offTall960 from '../../assets/landing/erou-stins-inalt-960.webp'
import onWide1280 from '../../assets/landing/erou-aprins-lat-1280.webp'
import onWide1920 from '../../assets/landing/erou-aprins-lat-1920.webp'
import onWide2560 from '../../assets/landing/erou-aprins-lat-2560.webp'
import onTall640 from '../../assets/landing/erou-aprins-inalt-640.webp'
import onTall960 from '../../assets/landing/erou-aprins-inalt-960.webp'

const TALL = '(max-width: 767px), (max-aspect-ratio: 1/1)'

const fromPrice = Math.min(...PFA_PLANS.map((plan) => plan.pricing.monthlyLei))

const FACTS = [
  { value: '0%', label: 'comision din curse' },
  { value: '0 lei', label: 'deschiderea PFA-ului, în abonament' },
  { value: `${fromPrice} lei`, label: 'pe lună, cel mai mic abonament' },
]

/**
 * Bulevardul, noaptea. Aceeași scenă randată de două ori — cu linia stinsă și cu linia aprinsă —
 * iar a doua se descoperă de jos în sus, ca și cum drumul s-ar aprinde în fața mașinii.
 */
export function LandingHero({ onStart }: { onStart: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const litImage = useRef<HTMLImageElement>(null)
  const [lit, setLit] = useState(false)

  // Linia se aprinde când poza ei a sosit și pagina vie a luat locul copiei salvate la build:
  // altfel animația s-ar consuma cât timp pagina e încă ascunsă.
  useEffect(() => {
    if (IS_PRERENDER) return
    let frame = 0
    const check = () => {
      const image = litImage.current
      if (image?.complete && image.naturalWidth > 0 && !document.getElementById('prerender')) setLit(true)
      else frame = requestAnimationFrame(check)
    }
    frame = requestAnimationFrame(check)
    return () => cancelAnimationFrame(frame)
  }, [])

  useScrollValue(
    ref,
    (rect) => Math.min(1, Math.max(0, window.scrollY / Math.max(1, rect.height))),
    (value) => ref.current?.style.setProperty('--out', value.toFixed(4)),
  )

  // Scena se înclină foarte puțin după mouse: adâncime, nu efect.
  useEffect(() => {
    const element = ref.current
    if (!element || IS_PRERENDER || prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    let frame = 0
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    const tick = () => {
      current.x += (target.x - current.x) * 0.06
      current.y += (target.y - current.y) * 0.06
      scene.current?.style.setProperty('translate', `${(current.x * -14).toFixed(2)}px ${(current.y * -8).toFixed(2)}px`)
      frame = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) > 0.002 ? requestAnimationFrame(tick) : 0
    }
    const onMove = (event: PointerEvent) => {
      target.x = (event.clientX / window.innerWidth) * 2 - 1
      target.y = (event.clientY / window.innerHeight) * 2 - 1
      if (!frame) frame = requestAnimationFrame(tick)
    }
    element.addEventListener('pointermove', onMove)
    return () => {
      element.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <section ref={ref} className="l-hero" data-tone="dark" aria-labelledby="hero-title">
      <div className="l-hero__zoom" aria-hidden>
        <div ref={scene} className="l-hero__scene">
          <picture>
            <source media={TALL} type="image/webp" srcSet={`${offTall640} 640w, ${offTall960} 960w`} sizes="100vw" />
            <img
              src={offWide1280}
              srcSet={`${offWide1280} 1280w, ${offWide1920} 1920w, ${offWide2560} 2560w`}
              sizes="100vw"
              alt=""
              width={2560}
              height={1440}
              fetchPriority="high"
            />
          </picture>
          <picture className="l-hero__lit" data-on={lit || undefined}>
            <source media={TALL} type="image/webp" srcSet={`${onTall640} 640w, ${onTall960} 960w`} sizes="100vw" />
            <img
              ref={litImage}
              src={onWide1280}
              srcSet={`${onWide1280} 1280w, ${onWide1920} 1920w, ${onWide2560} 2560w`}
              sizes="100vw"
              alt=""
              width={2560}
              height={1440}
              decoding="async"
            />
          </picture>
          {/* Sclipirea care trece prin linie, decupată exact pe forma ei din poză. */}
          {lit && (
            <svg className="l-hero__pulse" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">
              <defs>
                <clipPath id="l-lane">
                  <path d="M853 525 L900 525 L1182 720 L1092 720 Z M609 330 L615 330 L716 401 L713 411 Z" />
                </clipPath>
                <radialGradient id="l-spark">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </radialGradient>
              </defs>
              <g clipPath="url(#l-lane)">
                <ellipse className="l-hero__spark" rx="130" ry="70" fill="url(#l-spark)" />
              </g>
            </svg>
          )}
        </div>
      </div>
      <div className="l-hero__shade" aria-hidden />

      <div className="s-container s-container--wide l-hero__body">
        <div className="l-hero__copy">
          <Title as="h1" size="hero" id="hero-title" thin="Tu conduci." bold="Restul e la noi." />
          <p className="l-hero__lede">De la deschidere PFA și autorizații, până la contabilitate, Fleet, SPV și cheltuieli, într-un singur dashboard.</p>
          <div className="s-actions l-hero__actions">
            <Button size="xl" variant="primary" iconRight={LuArrowRight} onClick={onStart}>
              Începe acum
            </Button>
            <Button size="xl" variant="secondary" to="/abonamente-preturi">
              Vezi abonamentele
            </Button>
          </div>
        </div>
        <dl className="l-facts">
          {FACTS.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
