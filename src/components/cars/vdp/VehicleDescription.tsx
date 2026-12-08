import { useState } from 'react'

import { cx } from '../../dashboard/pfa-ui'

/**
 * Textul partenerului: patru rânduri, apoi „Citește mai mult" care expandează pe loc. Text simplu,
 * cu păstrarea rândurilor.
 */
export function VehicleDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false)
  const trimmed = text.trim()

  if (trimmed.length === 0) {
    return null
  }

  // Prag, nu măsurătoare: un text scurt nu are ce expanda.
  const clampable = trimmed.length > 220 || trimmed.split('\n').length > 4

  return (
    <div className="s-vdp-desc">
      <p className={cx('s-vdp-desc__text', clampable && !expanded && 's-vdp-desc__text--clamp')}>{trimmed}</p>
      {clampable && (
        <button type="button" className="s-vdp-more" onClick={() => setExpanded((value) => !value)}>
          {expanded ? 'Arată mai puțin' : 'Citește mai mult'}
        </button>
      )}
    </div>
  )
}
