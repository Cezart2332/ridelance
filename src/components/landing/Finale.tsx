import { useId, useRef } from 'react'
import { LuArrowRight } from 'react-icons/lu'

import { Button } from '../dashboard/pfa-ui'
import { Title } from '../site/Title'
import { clamp01, useScrollValue } from '../site/scroll'

import cityWide1280 from '../../assets/landing/oras-lat-1280.webp'
import cityWide1920 from '../../assets/landing/oras-lat-1920.webp'
import cityTall720 from '../../assets/landing/oras-inalt-720.webp'

/** „ℓ”-ul din logo, pe coordonatele semnului. */
const LOOP =
  'C 602 246.4 616.3 246.2 626.7 243.3 C 637.1 240.4 648.8 234.8 659.3 229.4 C 669.8 224 680.1 217.6 689.6 210.8 C 699.1 204 708.1 197.2 716.5 188.7 C 724.9 180.2 733 170.2 740 160 C 747 149.8 753.8 137.5 758.6 127.6 C 763.5 117.7 767.8 110.2 769.1 100.5 C 770.4 90.8 769.8 79.6 766.5 69.5 C 763.2 59.4 756.9 46.4 749.5 39.8 C 742.1 33.2 730.7 30.4 722 30 C 713.3 29.6 704.8 32.1 697.4 37.5 C 690 43 683.1 52.4 677.6 62.7 C 672.1 73 667.4 86.6 664.2 99.4 C 661 112.2 659 126.8 658.3 139.4 C 657.6 152 658.8 163.8 660 175 C 661.3 186.2 663.1 195.1 665.8 206.5 C 668.5 217.9 671.4 230.3 676.2 243.6 C 681 256.9 687.1 272.7 694.6 286.4 C 702.1 300.1 711.4 315.6 721.1 325.7 C 730.8 335.8 741.4 341.9 753 347 C 764.6 352.1 783.6 354.7 790.9 356.4 C 798.2 358.2 796 357.3 797 357.5'

/** Strada din fotografie: dreptele până la buclă, apoi bucla. Aliniate pe pixelii fiecărei poze. */
const VIEWS = {
  wide: { box: '0 0 1280 720', lead: 'M -43 326 L 98 325 L 300 319 C 335 318 345 315 375 303 L 455 270 C 490 256 530 254 597 247', transform: 'translate(-77.8 92.7) scale(1.41)' },
  tall: { box: '0 0 720 1012', lead: 'M 330 321 L 375 303 L 455 270 C 490 256 530 254 597 247', transform: 'translate(-410 85) scale(1.107)' },
}

/** Orașul noaptea, de sus: linia albastră pornește pe stradă și desenează semnul RIDElance. */
export function Finale({ onStart }: { onStart: () => void }) {
  const ref = useRef<HTMLElement>(null)

  useScrollValue(
    ref,
    (rect, viewport) => clamp01((viewport * 0.72 - rect.top) / (Math.min(rect.height, viewport) * 0.72)),
    (value) => {
      ref.current?.querySelectorAll<SVGPathElement>('path[data-draw]').forEach((path) => {
        path.style.strokeDashoffset = String(1 - value)
      })
      ref.current?.querySelectorAll<SVGSVGElement>('svg').forEach((svg) => {
        const path = svg.querySelector<SVGPathElement>('path[data-draw]')
        const tip = svg.querySelector<SVGCircleElement>('circle')
        if (!path || !tip) return
        const point = path.getPointAtLength(path.getTotalLength() * value)
        tip.setAttribute('cx', String(point.x))
        tip.setAttribute('cy', String(point.y))
        tip.style.opacity = value > 0.01 && value < 0.995 ? '1' : '0'
      })
    },
    { smoothing: 220 },
  )

  return (
    <section ref={ref} className="l-finale" data-tone="dark" aria-labelledby="finale-title">
      <div className="l-finale__city" aria-hidden>
        <picture>
          <source media="(max-width: 767px)" type="image/webp" srcSet={cityTall720} />
          <img src={cityWide1280} srcSet={`${cityWide1280} 1280w, ${cityWide1920} 1920w`} sizes="100vw" alt="" width={1920} height={1080} loading="lazy" decoding="async" />
        </picture>
        <Line view="wide" />
        <Line view="tall" />
      </div>
      <div className="l-finale__shade" aria-hidden />
      <div className="s-container s-container--wide l-finale__body">
        <Title id="finale-title" thin="Independent." bold="Dar nu singur." size="hero" />
        <div className="s-actions">
          <Button size="xl" variant="primary" iconRight={LuArrowRight} onClick={onStart}>
            Începe acum
          </Button>
          <Button size="xl" variant="secondary" to="/contact">
            Vorbește cu noi
          </Button>
        </div>
      </div>
    </section>
  )
}

function Line({ view }: { view: keyof typeof VIEWS }) {
  const { box, lead, transform } = VIEWS[view]
  const glow = useId()
  return (
    <svg className={`l-finale__line l-finale__line--${view}`} viewBox={box} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor="#c9efff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#5ccbf5" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={transform}>
        <path data-draw className="l-finale__halo" d={`${lead} ${LOOP}`} pathLength={1} />
        <path data-draw d={`${lead} ${LOOP}`} pathLength={1} />
        <circle r="34" fill={`url(#${glow})`} style={{ opacity: 0 }} />
      </g>
    </svg>
  )
}
