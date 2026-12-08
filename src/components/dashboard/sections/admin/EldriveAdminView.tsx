import { useCallback, useEffect, useState } from 'react'

import { getErrorMessage } from '../../../../utils/errorHandler'
import { eldriveService, type EldriveInviteAdmin } from '../../../../services/eldrive.service'
import { Badge, Button, Card, Dialog, Loading, Note } from '../../pfa-ui'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/**
 * Evidența Eldrive: cine e în contul de partener RIDElance. Invitațiile active ale clienților
 * fără abonament plătit stau primele — pe ele trebuie apăsat „Șterge”.
 */
export function EldriveAdminView() {
  const [invites, setInvites] = useState<EldriveInviteAdmin[] | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<EldriveInviteAdmin | null>(null)
  const [removing, setRemoving] = useState(false)

  const load = useCallback(() => {
    eldriveService
      .listInvites()
      .then((items) => {
        setInvites(items)
        setError('')
      })
      .catch((err) => setError(getErrorMessage(err, 'Nu am putut încărca evidența Eldrive.')))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const remove = async () => {
    if (!pending) return
    setRemoving(true)
    try {
      await eldriveService.removeInvite(pending.id)
      setPending(null)
      load()
    } catch (err) {
      setError(getErrorMessage(err, 'Ștergerea din Eldrive nu a reușit.'))
      setPending(null)
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="p-stack" style={{ gap: 20 }}>
      <header className="p-head">
        <h1>Eldrive</h1>
      </header>
      {error && <Note tone="neg">{error}</Note>}
      <Card flush>
        {invites === null ? (
          <Loading />
        ) : invites.length === 0 ? (
          <p className="p-muted" style={{ padding: 20 }}>
            Niciun client conectat la Eldrive.
          </p>
        ) : (
          <div className="p-table-wrap">
            <table className="p-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Email Eldrive</th>
                  <th>ID invitație</th>
                  <th>Abonament</th>
                  <th>Conectat din</th>
                  <th>Eldrive</th>
                  <th aria-label="Acțiuni" />
                </tr>
              </thead>
              <tbody>
                {invites.map((invite) => {
                  const active = invite.removedAtUtc === null
                  return (
                    <tr key={invite.id} style={{ opacity: active ? 1 : 0.55 }}>
                      <td>
                        <strong>{invite.clientName || '—'}</strong>
                        <div className="p-subtle p-xs">{invite.accountEmail}</div>
                      </td>
                      <td>{invite.eldriveEmail}</td>
                      <td>{invite.eldriveInviteId}</td>
                      <td>
                        {invite.subscriptionActive ? (
                          <Badge tone="pos">Activ</Badge>
                        ) : (
                          <Badge tone="neg">{invite.subscriptionStatus === 'Cancelled' ? 'Anulat' : 'Inactiv'}</Badge>
                        )}
                      </td>
                      <td>{formatDate(invite.createdAtUtc)}</td>
                      <td>{active ? <Badge tone="pos">Activ</Badge> : <Badge tone="neutral">{`Șters ${formatDate(invite.removedAtUtc!)}`}</Badge>}</td>
                      <td style={{ textAlign: 'right' }}>
                        {active && (
                          <Button size="sm" variant="ghost" className="p-neg" onClick={() => setPending(invite)}>
                            Șterge
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog
        open={pending !== null}
        onClose={() => !removing && setPending(null)}
        width={420}
        title="Scoți clientul din Eldrive?"
        footer={
          <>
            <Button onClick={() => setPending(null)} disabled={removing}>
              Renunță
            </Button>
            <Button variant="danger" onClick={remove} loading={removing} disabled={removing}>
              Șterge
            </Button>
          </>
        }
      >
        <p>
          {pending?.clientName} · {pending?.eldriveEmail}
        </p>
      </Dialog>
    </div>
  )
}
