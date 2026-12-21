import { useState } from 'react'
import { LuBuilding2, LuCreditCard, LuLandmark, LuPencil, LuUserCheck } from 'react-icons/lu'

import { SRL_PATHS } from '../../../../config/srlNavigation'
import { Badge, Button, Card, Check, Dialog, Field, Input, Money, Note, Page, PageHeader, Segmented, Select, useToast } from '../../pfa-ui'
import { carName } from '../data/fleet'
import { IS_SAMPLE } from '../data/sampleMode'
import { useFleet } from '../data/useFleet'
import { updateWorkspace, useWorkspace, type ActivationState, type PaymentTerms } from '../data/workspace'
import { CarPhoto } from '../FleetTile'
import { Lines, PageError, PageLoading, SoonPage } from '../parts'
import { useCompanyProfile } from '../useCompanyProfile'

const TITLE = 'Plăți online'
const DAYS = ['luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă', 'duminică']

const ACTIVATION: Record<ActivationState, { label: string; tone: 'pos' | 'warn' | 'neutral' }> = {
  active: { label: 'Active', tone: 'pos' },
  review: { label: 'În verificare', tone: 'warn' },
  inactive: { label: 'Neactivate', tone: 'neutral' },
}

const cycleText = (terms: PaymentTerms) => (terms.cycle === 'weekly' ? `Săptămânal, ${DAYS[terms.day - 1]}` : `Lunar, pe ${terms.day}`)
const methodsText = (terms: PaymentTerms) => [terms.online && 'card', terms.cash && 'numerar'].filter(Boolean).join(' și ')

export function SrlPaymentsPage() {
  return IS_SAMPLE ? <PaymentsPage /> : <SoonPage title={TITLE} icon={LuCreditCard} />
}

/** Activarea contului de comerciant și condițiile de plată: întâi ale firmei, apoi ale fiecărei mașini. */
function PaymentsPage() {
  const { data, error, reload } = useFleet()
  const { data: company } = useCompanyProfile()
  const workspace = useWorkspace()
  const [editing, setEditing] = useState<{ carId: string | null; title: string; terms: PaymentTerms } | null>(null)
  const toast = useToast()

  if (error && !data) return <PageError title={TITLE} message={error} onRetry={reload} />
  if (!data) return <PageLoading title={TITLE} />

  const state = ACTIVATION[workspace.activation]
  const setState = (activation: ActivationState) => () => updateWorkspace(() => ({ activation }))
  const steps = [
    { icon: LuBuilding2, label: 'Firmă', value: company?.legalName ?? 'Firma ta SRL' },
    { icon: LuUserCheck, label: 'Reprezentant', value: company?.legalRepresentative ?? 'Reprezentant legal' },
    { icon: LuLandmark, label: 'Cont de decontare', value: company?.iban ?? 'RO00 EXMP 0000 0000 0000 0000' },
  ]
  const editedId = editing?.carId ?? null

  return (
    <Page>
      <PageHeader title={TITLE} />
      <Card
        title="Cont de comerciant"
        icon={LuCreditCard}
        aside={<Badge tone={state.tone}>{state.label}</Badge>}
        footer={
          <div className="p-row p-row--wrap">
            {workspace.activation === 'inactive' && <Button variant="primary" onClick={setState('review')}>Trimite la verificare</Button>}
            {workspace.activation === 'review' && <Button variant="primary" onClick={setState('active')}>Aprobă în exemplu</Button>}
            <Button to={SRL_PATHS.profile}>Editează datele firmei</Button>
            {workspace.activation === 'active' && <Button variant="ghost" onClick={setState('inactive')}>Reia activarea</Button>}
          </div>
        }
      >
        <div className="p-paysteps">
          {steps.map(({ icon: Icon, label, value }) => (
            <div key={label}>
              <span className="p-item__icon p-item__icon--accent"><Icon aria-hidden /></span>
              <span style={{ minWidth: 0 }}>
                <span className="p-xs p-subtle">{label}</span>
                <span className="p-strong p-ellipsis" style={{ display: 'block' }} title={value}>{value}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="Condițiile firmei"
        aside={<Button size="sm" icon={LuPencil} onClick={() => setEditing({ carId: null, title: 'Condițiile firmei', terms: workspace.terms })}>Editează</Button>}
      >
        <Lines
          rows={[
            ['Metode acceptate', methodsText(workspace.terms)],
            ['Încasarea chiriei', cycleText(workspace.terms)],
            ['Garanție', <Money key="deposit" value={workspace.terms.deposit} decimals={0} />],
          ]}
        />
      </Card>

      <Card title="Pe mașini" bare>
        <ul className="p-list">
          {data.cars.map((car) => {
            const own = workspace.carTerms[car.id]
            const terms = own ?? workspace.terms
            return (
              <li key={car.id}>
                <span className="p-carthumb"><CarPhoto car={car} /></span>
                <span className="p-item__main">
                  <span className="p-row" style={{ gap: 8 }}>
                    <span className="p-item__title p-ellipsis">{carName(car)}</span>
                    {own && <Badge tone="accent">Condiții proprii</Badge>}
                  </span>
                  <span className="p-item__sub p-ellipsis" style={{ display: 'block' }}>{cycleText(terms)} · {methodsText(terms)}</span>
                </span>
                <span className="p-item__end">
                  <Button size="sm" onClick={() => setEditing({ carId: car.id, title: carName(car), terms })}>Editează</Button>
                </span>
              </li>
            )
          })}
        </ul>
      </Card>

      {editing && (
        <TermsForm
          title={editing.title}
          terms={editing.terms}
          onReset={
            editedId && workspace.carTerms[editedId]
              ? () => {
                  updateWorkspace((current) => ({ carTerms: Object.fromEntries(Object.entries(current.carTerms).filter(([id]) => id !== editedId)) }))
                  setEditing(null)
                }
              : undefined
          }
          onClose={() => setEditing(null)}
          onSave={(terms) => {
            updateWorkspace((current) => (editedId ? { carTerms: { ...current.carTerms, [editedId]: terms } } : { terms }))
            toast('Condițiile au fost salvate în exemplu.', 'success')
            setEditing(null)
          }}
        />
      )}
    </Page>
  )
}

interface TermsFormProps {
  title: string
  terms: PaymentTerms
  onSave: (terms: PaymentTerms) => void
  onReset?: () => void
  onClose: () => void
}

function TermsForm({ title, terms, onSave, onReset, onClose }: TermsFormProps) {
  const [draft, setDraft] = useState(terms)
  const [deposit, setDeposit] = useState(String(terms.deposit))
  const [error, setError] = useState<string | null>(null)

  const save = () => {
    const amount = Number(deposit.replace(',', '.'))
    if (!draft.online && !draft.cash) return setError('Alege cel puțin o metodă de plată.')
    if (!(amount >= 0)) return setError('Garanția nu poate fi negativă.')
    onSave({ ...draft, deposit: amount })
  }

  const days = draft.cycle === 'weekly' ? DAYS.map((day, index) => ({ value: String(index + 1), label: day })) : Array.from({ length: 28 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }))

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      width={440}
      onSubmit={save}
      footer={
        <>
          {onReset && <Button variant="ghost" onClick={onReset} style={{ marginRight: 'auto' }}>Revino la firmă</Button>}
          <Button variant="ghost" onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit">Salvează</Button>
        </>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      <Segmented<PaymentTerms['cycle']>
        label="Recurență"
        value={draft.cycle}
        onChange={(cycle) => setDraft({ ...draft, cycle, day: 1 })}
        options={[
          { value: 'weekly', label: 'Săptămânal' },
          { value: 'monthly', label: 'Lunar' },
        ]}
      />
      <div className="p-fields">
        <Field label="Ziua încasării">
          <Select aria-label="Ziua încasării" value={draft.day} onValueChange={(value) => setDraft({ ...draft, day: Number(value) })} options={days} />
        </Field>
        <Field label="Garanție (lei)"><Input inputMode="decimal" value={deposit} onChange={(event) => setDeposit(event.target.value)} /></Field>
      </div>
      <Check checked={draft.online} onChange={(online) => setDraft({ ...draft, online })}>Plată online cu cardul</Check>
      <Check checked={draft.cash} onChange={(cash) => setDraft({ ...draft, cash })}>Numerar la predare</Check>
    </Dialog>
  )
}
