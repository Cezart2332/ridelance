import { Check } from '../../components/dashboard/pfa-ui'

import type { FiscalProfileKey } from '../../services/fiscalProfile.service'
import { SITUATIONS } from './schema'

interface Props {
  /** Situațiile bifate; `[]` cu `none` = „Niciuna”. */
  selected: FiscalProfileKey[]
  none: boolean
  onChange: (selected: FiscalProfileKey[], none: boolean) => void
  disabled?: boolean
}

/**
 * Bifele situației fiscale. Se pot combina (pensionar și angajat), iar „Niciuna” le golește pe
 * celelalte — și invers: o bifă scoate „Niciuna”.
 */
export function SituationPicker({ selected, none, onChange, disabled }: Props) {
  const toggle = (key: FiscalProfileKey, checked: boolean) =>
    onChange(checked ? [...selected, key] : selected.filter((k) => k !== key), false)

  return (
    <div role="group" aria-label="Situația fiscală" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {SITUATIONS.map((situation) => (
        <Check key={situation.key} checked={selected.includes(situation.key)} onChange={(checked) => toggle(situation.key, checked)} disabled={disabled}>
          {situation.label}
        </Check>
      ))}
      <Check checked={none} onChange={(checked) => onChange([], checked)} disabled={disabled}>
        Niciuna
      </Check>
    </div>
  )
}
