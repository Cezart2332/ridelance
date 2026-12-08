import { cx } from '../dashboard/pfa-ui'

/**
 * Comutatorul de deasupra cardurilor de abonament: audiență (PFA / flotă) sau ciclu (lunar / anual).
 *
 * Trăiește aici, nu în pagină, fiindcă îl folosesc mai multe ecrane — pagina publică de Abonamente,
 * landingul și alegerea planului de după onboarding. Scris de două ori, ar fi ajuns să arate diferit
 * exact acolo unde utilizatorul face aceeași alegere.
 */
export function Switcher<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (next: T) => void
  options: { value: T; label: string; badge?: string }[]
  label?: string
}) {
  return (
    <div className="p-switcher" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={cx(option.value === value && 'is-on')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.badge && <span className="p-switcher__badge">{option.badge}</span>}
        </button>
      ))}
    </div>
  )
}
