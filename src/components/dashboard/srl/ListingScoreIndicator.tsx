import { LuLightbulb } from 'react-icons/lu'

import type { ScoreSuggestion } from '../../../services/cars.service'

/**
 * Scorul anunțului, așa cum îl vede proprietarul (spec §5.2). Cifra singură nu ajută pe nimeni —
 * sugestiile vin cu punctajul lor, la trecerea cu mouse-ul sau la focus.
 */
interface ListingScoreIndicatorProps {
  score: number
  suggestions: ScoreSuggestion[]
}

/** O măsură, nu o stare: rămâne în rampa de accent, cu opacitatea purtând diferența. */
function barOpacity(score: number): number {
  if (score >= 70) return 1
  if (score >= 40) return 0.6
  return 0.35
}

export function ListingScoreIndicator({ score, suggestions }: ListingScoreIndicatorProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)))

  return (
    <div className="p-score" tabIndex={0}>
      <div className="p-score__head">
        <span className="p-score__label">Scor anunț</span>
        <strong>{clamped}/100</strong>
        {suggestions.length > 0 && <LuLightbulb aria-hidden className="p-score__hint" />}
      </div>
      <div role="meter" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label="Scorul anunțului" className="p-score__bar">
        <span style={{ width: `${clamped}%`, opacity: barOpacity(clamped) }} />
      </div>
      <div className="p-score__pop" role="tooltip">
        {suggestions.length === 0 ? (
          'Anunțul are tot ce trebuie.'
        ) : (
          <>
            <strong>Cum crește scorul</strong>
            <ul>
              {suggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  {suggestion.label}: +{suggestion.points}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
