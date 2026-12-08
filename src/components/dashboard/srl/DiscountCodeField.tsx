import { useState } from 'react'

import { Button, Input } from '../pfa-ui'

/**
 * Codul de reducere pentru plățile per mașină, deasupra checkoutului Stripe. Stripe are și el un
 * câmp de cod, dar în dialogul îngust rămâne ascuns. Aici codul se aplică pe server.
 */
export function DiscountCodeField({
  busy,
  applied,
  onApply,
}: {
  busy: boolean
  /** Codul aflat acum pe plată. */
  applied: string | null
  onApply: (code: string) => void
}) {
  const [code, setCode] = useState(applied ?? '')
  const trimmed = code.trim()

  return (
    <div className="p-row" style={{ gap: 8, marginBottom: 16, alignItems: 'flex-start' }}>
      <Input
        aria-label="Cod de reducere"
        placeholder="Cod de reducere"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && trimmed && trimmed !== applied) onApply(trimmed)
        }}
        disabled={busy}
        autoCapitalize="characters"
        spellCheck={false}
        style={{ flex: 1, maxWidth: 280 }}
      />
      <Button onClick={() => onApply(trimmed)} disabled={busy || !trimmed || trimmed === applied}>
        {applied && trimmed === applied ? 'Aplicat' : 'Aplică'}
      </Button>
    </div>
  )
}
