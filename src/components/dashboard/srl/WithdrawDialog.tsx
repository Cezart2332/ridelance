import { useState } from 'react'

import { Button, Dialog, Field, Input, Money, Note, useToast } from '../pfa-ui'
import { dayOf } from './data/fleet'
import { newId, updateWorkspace } from './data/workspace'

/** Retragerea soldului în contul firmei. Există doar în modul exemplu, până apare serverul de plăți. */
export function WithdrawDialog({ open, balance, onClose }: { open: boolean; balance: number; onClose: () => void }) {
  return open ? <WithdrawForm balance={balance} onClose={onClose} /> : null
}

function WithdrawForm({ balance, onClose }: { balance: number; onClose: () => void }) {
  const [value, setValue] = useState(String(balance))
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const submit = () => {
    const amount = Math.round(Number(value.replace(',', '.')) * 100) / 100
    if (!(amount > 0)) return setError('Scrie suma de retras.')
    if (amount > balance) return setError('Suma e mai mare decât soldul.')
    updateWorkspace((current) => ({ withdrawals: [{ id: newId(), day: dayOf(new Date()), amount }, ...current.withdrawals] }))
    toast('Retragerea a fost înregistrată în exemplu.', 'success')
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Retrage bani"
      width={420}
      onSubmit={submit}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit">Retrage</Button>
        </>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      <div className="p-row p-row--between">
        <span className="p-muted">Sold disponibil</span>
        <Money value={balance} />
      </div>
      <Field label="Sumă (lei)">
        <Input inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} />
      </Field>
    </Dialog>
  )
}
