import type { MicroStepContext, MicroStepDef } from '../microStepTypes'

/**
 * Ecran read-only: ce urmează, cât costă, ce așteptăm de la noi. Primește doar linii de text,
 * niciodată markup.
 */
export function MicroInfoStep({ def, context }: { def: MicroStepDef; context: MicroStepContext }) {
  const lines = def.lines?.(context) ?? []

  return (
    <div className="o-infolines">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  )
}
