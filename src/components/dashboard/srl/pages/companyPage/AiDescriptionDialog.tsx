import { useState } from 'react'
import { LuSparkles } from 'react-icons/lu'

import {
  companyService,
  type CompanyDescriptionSuggestion,
  type CompanyPageHighlight,
} from '../../../../../services/company.service'
import { Button, Dialog, Field, Note, Textarea } from '../../../pfa-ui'
import { highlightIcon } from '../../../../company/highlightIcons'

/**
 * Propunerile modelului pentru textul paginii.
 *
 * Modelul primește datele reale ale flotei — câte mașini, ce mărci, ce prețuri, ce oraș — plus ce
 * scrie proprietarul în căsuța de aici. Nimic altceva: promptul îi interzice explicit să inventeze
 * asigurări incluse, vechime pe piață sau livrare gratuită, fiindcă textul ăsta ajunge pe o pagină
 * publică și devine o promisiune făcută în numele firmei.
 *
 * Nimic nu se salvează de aici. Alegerea unei variante o pune în formular, iar omul o citește și
 * o corectează înainte să apese Salvează — un text despre firma ta, publicat fără să-l fi citit,
 * e exact felul de ajutor pe care nu-l vrea nimeni.
 */

interface AiDescriptionDialogProps {
  open: boolean
  onClose: () => void
  onPick: (choice: { description: string; tagline: string | null; highlights: CompanyPageHighlight[] }) => void
}

export function AiDescriptionDialog({ open, onClose, onPick }: AiDescriptionDialogProps) {
  if (!open) return null
  return <AiDescriptionForm onClose={onClose} onPick={onPick} />
}

function AiDescriptionForm({ onClose, onPick }: Omit<AiDescriptionDialogProps, 'open'>) {
  const [hints, setHints] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<CompanyDescriptionSuggestion | null>(null)

  const generate = async () => {
    setLoading(true)
    setError(null)
    try {
      setSuggestion(await companyService.suggestDescription(hints.trim() || null))
    } catch (requestError) {
      setError(problemDetail(requestError) ?? 'N-am putut genera textul. Mai încearcă o dată.')
    } finally {
      setLoading(false)
    }
  }

  const pick = (description: string) => {
    onPick({
      description,
      tagline: suggestion?.tagline ?? null,
      highlights:
        suggestion?.highlights.map((highlight) => ({
          iconKey: highlight.iconKey,
          title: highlight.title,
          text: highlight.text,
        })) ?? [],
    })
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      width={900}
      title="Scrie descrierea cu AI"
      footer={
        <Button variant="ghost" onClick={onClose}>
          Închide
        </Button>
      }
    >
      <div className="p-stack" style={{ gap: 20 }}>
        <Field label="Ce vrei să se spună despre firmă" hint={`${hints.length}/600`}>
          <Textarea
            placeholder="predăm în 24 de ore, fără avans, mașini sub 5 ani"
            value={hints}
            onChange={(event) => setHints(event.target.value.slice(0, 600))}
            rows={3}
          />
        </Field>

        <div>
          <Button variant="primary" icon={LuSparkles} loading={loading} disabled={loading} onClick={() => void generate()}>
            {suggestion ? 'Mai generează o dată' : 'Generează'}
          </Button>
        </div>

        {error && <Note tone="warn">{error}</Note>}

        {suggestion && (
          <div className="p-stack" style={{ gap: 16 }}>
            {suggestion.tagline && (
              <div className="p-ai-tagline">
                <div className="p-section-label">Slogan propus</div>
                <strong>{suggestion.tagline}</strong>
              </div>
            )}

            {suggestion.highlights.length > 0 && (
              <div>
                <div className="p-section-label" style={{ marginBottom: 8 }}>
                  Avantaje propuse
                </div>
                <div className="p-row p-row--wrap" style={{ gap: 8 }}>
                  {suggestion.highlights.map((highlight) => {
                    const Icon = highlightIcon(highlight.iconKey)
                    return (
                      <span key={highlight.title} className="p-ai-chip">
                        <Icon size={16} color="var(--accent)" />
                        {highlight.title}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}

            {suggestion.descriptions.length === 0 ? (
              <Note>Modelul n-a întors nicio variantă. Mai încearcă o dată.</Note>
            ) : (
              <div className="p-stack" style={{ gap: 12 }}>
                {suggestion.descriptions.map((description, index) => (
                  <div key={description.slice(0, 40) + index} className="p-ai-option">
                    <p>{description}</p>
                    <div className="p-row p-row--between" style={{ marginTop: 11 }}>
                      <span className="p-xs p-subtle">{description.length} caractere</span>
                      <Button size="sm" variant="secondary" onClick={() => pick(description)}>
                        Folosește varianta
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="p-xs p-muted" style={{ margin: 0 }}>
              Nimic nu se publică până nu apeși Salvează.
            </p>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/**
 * Mesajul de la server, când există.
 *
 * Doar `detail` — acolo stă textul scris pe înțelesul omului. `title` poartă codul erorii
 * („CompanyDescription.Failed"), care n-are ce căuta într-o alertă.
 */
function problemDetail(error: unknown): string | null {
  const data = (error as { response?: { data?: { detail?: unknown } } })?.response?.data
  return typeof data?.detail === 'string' ? data.detail : null
}
