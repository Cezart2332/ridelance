import { useEffect, useState } from 'react'

import { api } from '../../../../lib/axios'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Card, Note } from '../../pfa-ui'

interface Request {
  userId: string
  email: string
  company: string | null
  cui: string | null
  confirmedAtUtc: string | null
}

export function FleetBcrRequests() {
  const [items, setItems] = useState<Request[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => api.get<Request[]>('/admin/fleet-bcr').then((response) => setItems(response.data))

  useEffect(() => {
    void load().catch(() => setError('Nu am putut încărca solicitările BCR ale SRL-urilor.'))
  }, [])

  return (
    <Card title="BCR · SRL" style={{ marginBottom: 24 }}>
      <div className="p-stack" style={{ gap: 14 }}>
        <p className="p-muted">Confirmă numai conturile eligibile pentru oferta BCR. Pentru un abonament deja plătit, reducerea se aplică facturilor următoare.</p>
        {error && <Note tone="neg">{error}</Note>}
        {items.length === 0 && <p>Nicio solicitare.</p>}
        {items.map((item) => (
          <div key={item.userId} className="p-row p-row--between p-row--wrap" style={{ gap: 12 }}>
            <div style={{ display: 'grid' }}>
              <span>{item.company ?? item.email}</span>
              <small className="p-subtle">
                {item.cui} · {item.email}
              </small>
            </div>
            <Button
              disabled={busy || !!item.confirmedAtUtc}
              onClick={async () => {
                setBusy(true)
                setError('')
                try {
                  await api.post(`/admin/fleet-bcr/${item.userId}/confirm`)
                  await load()
                } catch (e) {
                  setError(getErrorMessage(e, 'Confirmarea nu a reușit.'))
                } finally {
                  setBusy(false)
                }
              }}
            >
              {item.confirmedAtUtc ? '✓ Eligibilitate confirmată' : 'Confirmă eligibilitatea BCR'}
            </Button>
          </div>
        ))}
      </div>
    </Card>
  )
}
