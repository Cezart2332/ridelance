import { useEffect, useState } from 'react'

import { Button, cx } from '../../dashboard/pfa-ui'
import { formatLei } from '../../../utils/vehiclePricing'
import { VDP } from './vdpLayout'

/**
 * Bara de secțiuni, lipită sub headerul site-ului. Spune unde ești în pagină și, după ce galeria a
 * ieșit din ecran, ține prețul și acțiunea la îndemână. Secțiunea activă se citește cu
 * `IntersectionObserver`, nu cu un ascultător de `scroll`.
 */

export interface NavSection {
  id: string
  label: string
}

interface VehicleSectionNavProps {
  sections: NavSection[]
  /** Elementul care, odată ieșit din ecran, aduce prețul în bară (galeria). */
  priceAnchor: HTMLElement | null
  pricePerWeek: number
  oldPrice?: number | null
  discounted: boolean
  ctaLabel: string
  onCta: () => void
}

export function VehicleSectionNav({ sections, priceAnchor, pricePerWeek, oldPrice, discounted, ctaLabel, onCta }: VehicleSectionNavProps) {
  const [active, setActive] = useState(sections[0]?.id ?? '')
  const [showPrice, setShowPrice] = useState(false)

  useEffect(() => {
    const elements = sections
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => element !== null)

    if (elements.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        // Secțiunea activă e cea mai de sus dintre cele vizibile.
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: `-${VDP.headerOffset.md + 8}px 0px -55% 0px`, threshold: 0 },
    )

    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [sections])

  useEffect(() => {
    if (!priceAnchor) return

    const observer = new IntersectionObserver(([entry]) => setShowPrice(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 })
    observer.observe(priceAnchor)
    return () => observer.disconnect()
  }, [priceAnchor])

  const goTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (sections.length === 0) return null

  return (
    <div className={cx('s-vdp-nav', showPrice && 'is-priced')}>
      <div className="s-vdp__shell s-vdp-nav__row">
        <div className="s-vdp-nav__tabs">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => goTo(section.id)}
              aria-current={section.id === active ? 'true' : undefined}
              className={cx(section.id === active && 'is-on')}
            >
              {section.label}
            </button>
          ))}
        </div>

        {/* Rezumatul de preț apare abia când prețul real a ieșit din ecran. */}
        <div className="s-vdp-nav__price" aria-hidden={!showPrice}>
          <div>
            <div className="s-vdp-nav__amount">
              {discounted && oldPrice != null && <s>{formatLei(oldPrice)}</s>}
              <strong>{formatLei(pricePerWeek)} lei</strong>
            </div>
            <span>pe săptămână, fără plată online</span>
          </div>
          <Button variant="primary" onClick={onCta} tabIndex={showPrice ? undefined : -1}>
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
