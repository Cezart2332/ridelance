import { useState } from 'react'

import { Button, Field, Input } from '../../../../components/dashboard/pfa-ui'

import { accountingApi } from '../../api/accountingApi'
import type { PfaAddress } from '../../api/types'
import { Fact, ReasonDialog } from '../components'
import { useNotify } from '../notify'

const EMPTY: PfaAddress = { street: null, number: null, city: null, county: null }

function addressText(address: PfaAddress | null | undefined): string {
  if (!address) return ''
  const street = [address.street, address.number].filter(Boolean).join(' ')
  return [street, address.city, address.county ? `jud. ${address.county}` : null].filter(Boolean).join(', ')
}

/** Domiciliul fiscal al PFA-ului: adresa din antetul declarațiilor ANAF (D100, D301, D390). */
export function AddressSection({
  pfaId,
  address,
  readOnly,
  onChanged,
}: {
  pfaId: string
  address: PfaAddress | null | undefined
  readOnly: boolean
  onChanged: () => void
}) {
  const notify = useNotify()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<PfaAddress>(EMPTY)

  const edit = () => {
    setForm(address ?? EMPTY)
    setOpen(true)
  }

  const field = (key: keyof PfaAddress, label: string) => (
    <Field label={label} htmlFor={`addr-${key}`}>
      <Input id={`addr-${key}`} value={form[key] ?? ''} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} />
    </Field>
  )

  return (
    <div className="ac-stack" data-testid="pfa-address">
      <div className="ac-row ac-row--between ac-row--lg">
        <Fact label="Domiciliul fiscal">{addressText(address) || 'Necompletat'}</Fact>
        {!readOnly && (
          <Button size="sm" onClick={edit}>
            Modifică
          </Button>
        )}
      </div>

      <ReasonDialog
        open={open}
        title="Modifică: Domiciliul fiscal"
        showReason={false}
        canSubmit={Boolean(form.street?.trim() && form.city?.trim())}
        onClose={() => setOpen(false)}
        onSubmit={async () => {
          await accountingApi.pfas.updateAddress(pfaId, form)
          notify('Adresa a fost salvată.', 'success')
          onChanged()
        }}
      >
        <div className="ac-fields ac-fields--addr">
          {field('street', 'Stradă')}
          {field('number', 'Număr')}
          {field('city', 'Localitate')}
          {field('county', 'Județ')}
        </div>
      </ReasonDialog>
    </div>
  )
}
