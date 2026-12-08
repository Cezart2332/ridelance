export type AccountType = 'Client' | 'CarPoster'

const OPTIONS = [
  { value: 'Client' as const, title: 'PFA' },
  { value: 'CarPoster' as const, title: 'SRL' },
]

interface AccountTypeChoiceProps {
  value: AccountType
  onChange: (value: AccountType) => void
  disabled?: boolean
}

/**
 * Tipul de cont se alege obligatoriu aici, nu în onboarding: onboardingul există doar pentru PFA,
 * iar un cont de SRL nu trece prin el niciodată. Decide și rolul (`UserRole`) și dashboardul unde
 * aterizezi.
 *
 * Arată ca un comutator cu două poziții, pe rândul câmpurilor, ca să nu rupă ritmul formularului.
 */
export function AccountTypeChoice({ value, onChange, disabled = false }: AccountTypeChoiceProps) {
  return (
    <div role="radiogroup" aria-label="Tipul contului" className="a-segment">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.title}
        </button>
      ))}
    </div>
  )
}
