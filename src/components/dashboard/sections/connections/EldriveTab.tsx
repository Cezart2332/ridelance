import { useEffect, useState } from 'react'

import eldriveLogo from '../../../../assets/partners/eldrive.png'
import { eldriveService, type EldriveConnection } from '../../../../services/eldrive.service'
import { userService } from '../../../../services/user.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Button, Card, Field, Input, Note, Skeleton, Status } from '../../pfa-ui'

const dateLabel = (value: string | null) => (value ? new Date(value).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')

/**
 * Eldrive: o invitație în contul de partener RIDElance, pe adresa contului Eldrive; dacă adresa
 * are deja cont, invitația e acceptată pe loc.
 */
export function EldriveTab() {
  const [connection, setConnection] = useState<EldriveConnection | null>(null)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([eldriveService.getConnection(), userService.getProfile().catch(() => null)])
      .then(([current, profile]) => {
        if (cancelled) return
        setConnection(current)
        if (profile?.email) setEmail(profile.email)
      })
      .catch((err) => !cancelled && setError(getErrorMessage(err, 'Nu am putut încărca conexiunea Eldrive.')))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const connect = async () => {
    setSaving(true)
    setError('')
    try {
      setConnection(await eldriveService.connect(email.trim()))
    } catch (err) {
      setError(getErrorMessage(err, 'Conectarea Eldrive nu a reușit.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Skeleton h={140} r={14} />

  return (
    <Card
      title={<img src={eldriveLogo} alt="Eldrive" style={{ height: 22, width: 'auto', display: 'block' }} />}
      aside={<Status tone={connection?.connected ? 'pos' : 'neutral'}>{connection?.connected ? 'Conectat' : 'Neconectat'}</Status>}
    >
      {connection?.connected ? (
        <dl className="p-kv">
          <dt>Email cont Eldrive</dt>
          <dd>{connection.email ?? '—'}</dd>
          <dt>Conectat din</dt>
          <dd>{dateLabel(connection.connectedAtUtc)}</dd>
        </dl>
      ) : (
        <form
          className="p-row"
          style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}
          onSubmit={(event) => {
            event.preventDefault()
            void connect()
          }}
        >
          <div style={{ flex: '1 1 260px', maxWidth: 420 }}>
            <Field label="Email cont Eldrive">
              <Input type="email" value={email} disabled={saving} onChange={(event) => setEmail(event.target.value)} />
            </Field>
          </div>
          <Button type="submit" variant="primary" loading={saving} disabled={!email.trim()}>
            Conectează
          </Button>
        </form>
      )}
      {error && (
        <div style={{ marginTop: 12 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}
    </Card>
  )
}
