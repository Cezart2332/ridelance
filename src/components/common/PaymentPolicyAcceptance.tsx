interface PaymentPolicyAcceptanceProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function PaymentPolicyAcceptance({ checked, onChange, disabled = false }: PaymentPolicyAcceptanceProps) {
  return (
    <label className="p-check p-policy">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>
        Am citit si accept{' '}
        <a href="/politica-plati-abonamente" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
          Politica de Plati, Abonamente si Rambursari RIDElance
        </a>
        .
      </span>
    </label>
  )
}
