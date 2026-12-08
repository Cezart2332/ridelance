import { Button, Note } from '../../dashboard/pfa-ui'

/**
 * Dosarul a fost respins. Ecranul are un singur rol: să spună de ce și să redeschidă fluxul de
 * întrebări. Apare doar când adminul a întors decizia.
 */
export function PfaRejectedCard({ reviewNote, onRetry }: { reviewNote?: string | null; onRetry: () => void }) {
  return (
    <section className="o-panel o-panel--neg">
      <Note tone="neg" title="Dosarul tău PFA a fost respins.">
        {reviewNote ? `Motiv: ${reviewNote}` : undefined}
      </Note>
      <div className="o-gap-t">
        <Button variant="primary" size="lg" onClick={onRetry}>
          Completează din nou
        </Button>
      </div>
    </section>
  )
}
