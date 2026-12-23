import type { ReactNode } from 'react'
import { LuPlus, LuTrash2 } from 'react-icons/lu'

import type { CompanyPageContent, HighlightIconKey } from '../../../../../services/company.service'
import { Button, Field, IconButton, Input, Select, Textarea } from '../../../pfa-ui'
import { HIGHLIGHT_ICON_KEYS, highlightIcon } from '../../../../company/highlightIcons'

/**
 * Conținutul secțiunilor proprii ale mini-site-ului.
 *
 * Nicio secțiune nu are comutator de pornit/oprit: apare pe pagină dacă are conținut, dispare
 * când se golește. De aceea starea goală de aici spune ce se întâmplă dacă o lași așa — altfel
 * proprietarul ar căuta un buton „ascunde" care nu există.
 */

const LIMITS = { highlights: 6, schedule: 7, coverage: 12, faq: 8 }

/** Zilele obișnuite, ca prim rând să fie un click, nu o tastare. */
const DEFAULT_DAYS = ['Luni – Vineri', 'Sâmbătă', 'Duminică']

interface PageSectionsPanelProps {
  content: CompanyPageContent
  onChange: (content: CompanyPageContent) => void
  /** Doar listele astea, când se editează un singur bloc. Implicit, toate. */
  only?: readonly PageList[]
}

export type PageList = 'highlights' | 'schedule' | 'areas' | 'faq'

export function PageSectionsPanel({ content, onChange, only }: PageSectionsPanelProps) {
  const shows = (list: PageList) => !only || only.includes(list)
  const patch = (partial: Partial<CompanyPageContent>) => onChange({ ...content, ...partial })

  return (
    <div className="p-stack" style={{ gap: 32 }}>
      {shows('highlights') && (
      <ListSection
        title="De ce noi"
        count={content.highlights.length}
        max={LIMITS.highlights}
        emptyNote="Fără niciun avantaj, secțiunea nu apare pe pagină."
        onAdd={() => patch({ highlights: [...content.highlights, { iconKey: 'check', title: '', text: '' }] })}
      >
        {content.highlights.map((highlight, index) => (
          <Row key={index} onRemove={() => patch({ highlights: content.highlights.filter((_, i) => i !== index) })}>
            <div className="p-secrow p-secrow--hl">
              <Field label="Iconiță">
                <Select
                  value={highlight.iconKey}
                  onValueChange={(value) =>
                    patch({ highlights: replaceAt(content.highlights, index, { ...highlight, iconKey: value as HighlightIconKey }) })
                  }
                  options={HIGHLIGHT_ICON_KEYS.map((key) => {
                    const Icon = highlightIcon(key)
                    return { value: key, label: <Icon size={20} color="var(--accent)" />, text: key }
                  })}
                  aria-label="Iconiță"
                />
              </Field>
              <Field label="Titlu">
                <Input
                  value={highlight.title}
                  onChange={(event) =>
                    patch({ highlights: replaceAt(content.highlights, index, { ...highlight, title: event.target.value.slice(0, 60) }) })
                  }
                />
              </Field>
              <Field label="Explicație">
                <Input
                  value={highlight.text}
                  onChange={(event) =>
                    patch({ highlights: replaceAt(content.highlights, index, { ...highlight, text: event.target.value.slice(0, 200) }) })
                  }
                />
              </Field>
            </div>
          </Row>
        ))}
      </ListSection>
      )}

      {shows('schedule') && (
      <ListSection
        title="Program"
        count={content.schedule.length}
        max={LIMITS.schedule}
        emptyNote="Fără niciun rând, secțiunea „Program și zone” apare doar dacă ai completat zonele."
        onAdd={() =>
          patch({
            schedule: [...content.schedule, { day: DEFAULT_DAYS[content.schedule.length] ?? '', hours: '' }],
          })
        }
      >
        {content.schedule.map((row, index) => (
          <Row key={index} onRemove={() => patch({ schedule: content.schedule.filter((_, i) => i !== index) })}>
            <div className="p-secrow p-secrow--two">
              <Field label="Zile">
                <Input
                  placeholder="Luni – Vineri"
                  value={row.day}
                  onChange={(event) => patch({ schedule: replaceAt(content.schedule, index, { ...row, day: event.target.value.slice(0, 40) }) })}
                />
              </Field>
              <Field label="Interval">
                <Input
                  placeholder="09:00 – 18:00"
                  value={row.hours}
                  onChange={(event) => patch({ schedule: replaceAt(content.schedule, index, { ...row, hours: event.target.value.slice(0, 60) }) })}
                />
              </Field>
            </div>
          </Row>
        ))}
      </ListSection>
      )}

      {shows('areas') && (
      <ListSection
        title="Zone de predare"
        count={content.coverageAreas.length}
        max={LIMITS.coverage}
        emptyNote="Zonele apar ca etichete lângă program."
        onAdd={() => patch({ coverageAreas: [...content.coverageAreas, ''] })}
      >
        <div className="p-secareas">
          {content.coverageAreas.map((area, index) => (
            <div key={index} className="p-row" style={{ gap: 4, alignItems: 'flex-end' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Field label={`Zona ${index + 1}`}>
                  <Input
                    value={area}
                    onChange={(event) => patch({ coverageAreas: replaceAt(content.coverageAreas, index, event.target.value.slice(0, 60)) })}
                  />
                </Field>
              </div>
              <RemoveButton onClick={() => patch({ coverageAreas: content.coverageAreas.filter((_, i) => i !== index) })} />
            </div>
          ))}
        </div>

        <div style={{ marginTop: 16 }}>
          <Field label="Precizare (opțional)">
            <Textarea
              placeholder="Predare gratuită în București, în rest cu tarif."
              value={content.coverageNote ?? ''}
              onChange={(event) => patch({ coverageNote: event.target.value.slice(0, 400) || null })}
              rows={2}
            />
          </Field>
        </div>
      </ListSection>
      )}

      {shows('faq') && (
      <ListSection
        title="Întrebări frecvente"
        count={content.faq.length}
        max={LIMITS.faq}
        emptyNote="Fără nicio întrebare, secțiunea nu apare pe pagină."
        onAdd={() => patch({ faq: [...content.faq, { question: '', answer: '' }] })}
      >
        {content.faq.map((entry, index) => (
          <Row key={index} onRemove={() => patch({ faq: content.faq.filter((_, i) => i !== index) })}>
            <div className="p-stack" style={{ gap: 12, flex: 1, minWidth: 0 }}>
              <Field label="Întrebare">
                <Input
                  value={entry.question}
                  onChange={(event) => patch({ faq: replaceAt(content.faq, index, { ...entry, question: event.target.value.slice(0, 160) }) })}
                />
              </Field>
              {/* Un răspuns gol nu se salvează: o întrebare fără răspuns arată ca o pagină ruptă. */}
              <Field label="Răspuns" error={entry.question.trim() && !entry.answer.trim() ? 'Fără răspuns, întrebarea nu se salvează.' : undefined}>
                <Textarea
                  value={entry.answer}
                  onChange={(event) => patch({ faq: replaceAt(content.faq, index, { ...entry, answer: event.target.value.slice(0, 800) }) })}
                  rows={2}
                />
              </Field>
            </div>
          </Row>
        ))}
      </ListSection>
      )}
    </div>
  )
}

function ListSection({
  title,
  count,
  max,
  emptyNote,
  onAdd,
  children,
}: {
  title: string
  count: number
  max: number
  emptyNote: string
  onAdd: () => void
  children: ReactNode
}) {
  return (
    <div>
      <div className="p-row p-row--between" style={{ gap: 16, marginBottom: 13 }}>
        <h3 className="p-secttl">{title}</h3>
        <Button size="sm" variant="ghost" icon={LuPlus} disabled={count >= max} onClick={onAdd}>
          {count >= max ? `Maximum ${max}` : 'Adaugă'}
        </Button>
      </div>

      {count === 0 ? <p className="p-small p-subtle" style={{ margin: '0 0 8px' }}>{emptyNote}</p> : null}

      <div className="p-stack" style={{ gap: 12 }}>
        {children}
      </div>
    </div>
  )
}

function Row({ onRemove, children }: { onRemove: () => void; children: ReactNode }) {
  return (
    <div className="p-row" style={{ gap: 4, alignItems: 'flex-start' }}>
      {children}
      <RemoveButton onClick={onRemove} />
    </div>
  )
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return <IconButton size="sm" icon={LuTrash2} label="Șterge rândul" className="p-secremove" onClick={onClick} />
}

function replaceAt<T>(list: T[], index: number, value: T): T[] {
  return list.map((item, i) => (i === index ? value : item))
}
