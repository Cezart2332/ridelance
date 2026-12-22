import { useState } from 'react'

import { Button, Field, Select } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { CategoryDeductibility, DeductibilityChoice, OwnDeductibility } from '../../api/types'
import { formatDate } from '../../format'
import { ReasonDialog } from '../components'
import { useNotify } from '../notify'
import { DateField } from '../../../../components/common/DateField'

const LABEL: Record<DeductibilityChoice, string> = {
  '100_PERCENT': '100%',
  '50_PERCENT': '50%',
  NON_DEDUCTIBLE: 'Nedeductibil',
  SPECIAL_RULE: 'Regim special',
  ANNUAL_LIMIT: 'Max. 2% pe an',
}

/** Valoarea din select: `GLOBAL` = fără procent propriu, urmează regula globală. */
type Choice = OwnDeductibility | 'GLOBAL'

/**
 * Cât se deduce din fiecare categorie de cheltuieli pentru acest client. Implicit, regula globală a
 * categoriei; un procent propriu se adaugă în istoric de la o dată, cu justificare, ca orice setare,
 * iar cheltuielile din lunile deschise se recalculează.
 *
 * Categoriile auto urmează „Deductibilitate cheltuieli auto” de mai sus, iar amortizarea nu are
 * procent: rândurile lor arată ce se aplică, fără să se poată schimba aici.
 */
export function CategoryDeductibilitySection({
  pfaId,
  categories,
  readOnly,
  defaultValidFrom,
  onChanged,
}: {
  pfaId: string
  categories: CategoryDeductibility[]
  readOnly: boolean
  defaultValidFrom: string
  onChanged: () => void
}) {
  const notify = useNotify()
  const [editing, setEditing] = useState<CategoryDeductibility | null>(null)
  const [choice, setChoice] = useState<Choice>('GLOBAL')
  const [validFrom, setValidFrom] = useState(defaultValidFrom)

  const open = (category: CategoryDeductibility) => {
    setChoice(category.own ?? 'GLOBAL')
    setValidFrom(defaultValidFrom)
    setEditing(category)
  }

  if (categories.length === 0) return null

  return (
    <section className="ac-card">
      <div className="ac-stack">
        <h2 className="ac-title">Cheltuieli deductibile</h2>
        <div className="ac-tablewrap ac-tablewrap--flat">
          <table className="p-table ac-table--dense">
            <thead>
              <tr>
                <th>Categorie</th>
                <th>Global</th>
                <th>Pentru acest client</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => {
                const editable = !readOnly && (category.source === 'Global' || category.source === 'Client')
                return (
                  <tr key={category.category}>
                    <td>{category.label}</td>
                    <td className="ac-num ac-muted">{LABEL[category.global]}</td>
                    <td className="ac-num" style={{ fontWeight: category.source === 'Client' ? 700 : 400 }}>
                      {category.source === 'Client'
                        ? `${LABEL[category.effective]} · din ${formatDate(category.ownFrom)}`
                        : category.source === 'Vehicle'
                          ? `${LABEL[category.effective]} · setarea auto`
                          : category.source === 'Special'
                            ? LABEL[category.effective]
                            : 'Ca global'}
                    </td>
                    <td className="p-r">
                      {editable && (
                        <Button size="sm" onClick={() => open(category)}>
                          Modifică
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ReasonDialog
        open={editing !== null}
        title={editing ? `Deductibilitate: ${editing.label}` : ''}
        description="Procentul nou se adaugă în istoric de la data aleasă; cheltuielile din lunile deschise se recalculează."
        reasonLabel="Observație / justificare"
        canSubmit={Boolean(validFrom) && editing !== null && choice !== (editing.own ?? 'GLOBAL')}
        onClose={() => setEditing(null)}
        onSubmit={async (note) => {
          if (!editing) return
          await accountingApi.pfas.updateCategoryDeductibility(pfaId, {
            category: editing.category,
            value: choice === 'GLOBAL' ? null : choice,
            validFrom,
            note,
          })
          notify('Procentul a fost adăugat în istoric.', 'success')
          onChanged()
        }}
      >
        {editing && (
          <Field label="Deductibil">
            <Select
              aria-label="Deductibil"
              value={choice}
              onValueChange={(value) => setChoice(value as Choice)}
              options={[
                { value: 'GLOBAL', label: `Ca global (${LABEL[editing.global]})` },
                { value: '100_PERCENT', label: '100%' },
                { value: '50_PERCENT', label: '50%' },
                { value: 'NON_DEDUCTIBLE', label: 'Nedeductibil' },
              ]}
            />
          </Field>
        )}
        <DateField
          label="Valabil de la"
          value={validFrom}
          onChange={(value) => setValidFrom(value)}
        />
      </ReasonDialog>
    </section>
  )
}
