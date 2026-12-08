import type { KeyboardEvent } from 'react'
import { LuCheck, LuMapPin } from 'react-icons/lu'

import type { ConsultoOffice } from '../../../services/companyFormation.service'

/**
 * Alegerea zonei în care primești sediul social, pentru cine nu are unde să-l declare.
 *
 * O grilă de carduri, nu un `<Select>`: sunt paisprezece opțiuni scurte, toate egale ca
 * importanță, iar alegerea e geografică — pe carduri se citesc dintr-o privire, într-o listă
 * derulantă trebuie deschise și parcurse.
 *
 * Prețul nu apare deloc aici. La pasul ăsta întrebarea e „unde", nu „cât"; suma are ecranul ei
 * de plată, iar repetată pe paisprezece carduri ar fi doar zgomot.
 *
 * Semantica rămâne de radiogroup, cu tot ce implică: săgețile mută selecția, Space/Enter
 * confirmă, `aria-checked` spune adevărul.
 */

const PREVIOUS = ['ArrowUp', 'ArrowLeft']
const NEXT = ['ArrowDown', 'ArrowRight']

export function OfficeZonePicker({
  offices,
  value,
  onChange,
  disabled,
}: {
  offices: ConsultoOffice[]
  value: string | null
  onChange: (officeId: string) => void
  disabled?: boolean
}) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || ![...PREVIOUS, ...NEXT].includes(event.key)) return
    event.preventDefault()

    const current = offices.findIndex((o) => o.id === value)
    const step = NEXT.includes(event.key) ? 1 : -1
    const next =
      current < 0
        ? step > 0
          ? 0
          : offices.length - 1
        : (current + step + offices.length) % offices.length

    onChange(offices[next].id)
  }

  return (
    <div role="radiogroup" aria-label="Zona sediului social" onKeyDown={handleKeyDown} className="o-zones">
      {offices.map((office, index) => {
        const selected = office.id === value
        // Un singur tab-stop pentru tot grupul, ca la radio-urile native.
        const tabIndex = selected || (value === null && index === 0) ? 0 : -1

        return (
          <div
            key={office.id}
            role="radio"
            aria-checked={selected}
            aria-disabled={disabled}
            tabIndex={disabled ? -1 : tabIndex}
            onClick={disabled ? undefined : () => onChange(office.id)}
            className={`o-zone${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
          >
            {selected && (
              <span className="o-zone__tick" aria-hidden>
                <LuCheck strokeWidth={3} />
              </span>
            )}
            <LuMapPin className="o-zone__pin" aria-hidden />
            <p className="o-zone__name">{office.zona}</p>
            <p className="o-zone__county">{office.judet}</p>
          </div>
        )
      })}
    </div>
  )
}
