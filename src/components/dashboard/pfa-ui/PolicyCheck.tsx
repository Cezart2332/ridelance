import { Check } from './primitives'

/** Acordul cu politica de plăți, în kitul PFA. Aceeași formulare ca pe site. */
export function PolicyCheck({ checked, onChange, disabled }: { checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <Check checked={checked} onChange={onChange} disabled={disabled}>
      <span className="p-muted">
        Am citit și accept{' '}
        <a href="/politica-plati-abonamente" target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}>
          Politica de Plăți, Abonamente și Rambursări RIDElance
        </a>
        .
      </span>
    </Check>
  )
}
