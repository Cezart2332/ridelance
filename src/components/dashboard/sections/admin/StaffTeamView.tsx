import { useEffect, useState, type FormEvent } from 'react'

import { Button, Field, Input, Note, Select } from '../../pfa-ui'
import { Badge, DataPanel, PageHeading, PanelCard, PersonCell, RowActions } from '../../../panel/ui'
import { staffService, type StaffMember, type StaffOverview, type StaffRole } from '../../../../services/staff.service'
import { getErrorMessage } from '../../../../utils/errorHandler'

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString('ro-RO') : '—')

/**
 * „Echipă”: membrii (Admin, Contabil) cu starea 2FA, invitațiile deschise și formularul de
 * invitare. Adminii îi invită doar proprietarul; resetarea 2FA a unui admin, tot el.
 */
export function StaffTeamView({ onNotify }: { onNotify: (message: string, severity: 'success' | 'error') => void }) {
  const [data, setData] = useState<StaffOverview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<StaffRole>('Contabil')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    staffService
      .get()
      .then((value) => {
        if (!active) return
        setData(value)
        setError(null)
      })
      .catch((cause) => active && setError(getErrorMessage(cause, 'Echipa nu a putut fi încărcată.')))
    return () => {
      active = false
    }
  }, [version])

  const reload = () => setVersion((value) => value + 1)

  const invite = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !fullName.trim() || !email.trim()) return
    setBusy(true)
    try {
      await staffService.invite(fullName.trim(), email.trim(), role)
      onNotify(`Invitația a fost trimisă la ${email.trim()}.`, 'success')
      setFullName('')
      setEmail('')
      setRole('Contabil')
      reload()
    } catch (cause) {
      onNotify(getErrorMessage(cause, 'Invitația nu a putut fi trimisă.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const run = async (action: () => Promise<void>, success: string) => {
    try {
      await action()
      onNotify(success, 'success')
      reload()
    } catch (cause) {
      onNotify(getErrorMessage(cause, 'Acțiunea nu a reușit.'), 'error')
    }
  }

  const canReset = (member: StaffMember) => !member.isOwner && member.twoFactorEnabled && (member.role === 'Contabil' || Boolean(data?.canInviteAdmins))

  return (
    <div style={{ minWidth: 0 }}>
      <PageHeading title="Echipă" />
      {error && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      <div className="p-team">
        <div className="p-stack" style={{ gap: 12, minWidth: 0 }}>
          <DataPanel>
            <div className="p-table-wrap">
              <table className="p-table" style={{ minWidth: 620 }}>
                <thead>
                  <tr>
                    <th>Membru</th>
                    <th>Rol</th>
                    <th>2FA</th>
                    <th>Ultima activitate</th>
                    <th style={{ width: 48 }} aria-label="Acțiuni" />
                  </tr>
                </thead>
                <tbody>
                  {(data?.members ?? []).map((member) => (
                    <tr key={member.id} style={member.closed ? { opacity: 0.5 } : undefined}>
                      <td>
                        <PersonCell name={member.name || member.email} meta={member.email} />
                      </td>
                      <td>
                        <div className="p-row" style={{ gap: 4 }}>
                          <Badge toneName={member.role === 'Admin' ? 'blue' : 'gray'}>{member.role === 'Admin' ? 'Admin' : 'Contabil'}</Badge>
                          {member.isOwner && <Badge toneName="green">Proprietar</Badge>}
                        </div>
                      </td>
                      <td>{member.twoFactorEnabled ? <Badge toneName="green">Activ</Badge> : <Badge toneName="yellow">De configurat</Badge>}</td>
                      <td className="p-muted">{formatDate(member.lastActivityAtUtc)}</td>
                      <td style={{ textAlign: 'right', paddingRight: 8 }}>
                        {canReset(member) && (
                          <RowActions
                            label={`Acțiuni pentru ${member.name}`}
                            actions={[
                              {
                                label: 'Resetează 2FA',
                                danger: true,
                                onClick: () => {
                                  if (window.confirm(`Resetezi autentificarea în doi pași pentru ${member.name || member.email}? Va trebui s-o configureze din nou la următorul login.`)) {
                                    void run(() => staffService.resetTwoFactor(member.id), '2FA a fost resetat.')
                                  }
                                },
                              },
                            ]}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DataPanel>

          {data && data.invitations.length > 0 && (
            <PanelCard title="Invitații trimise">
              <div className="p-stack" style={{ gap: 8 }}>
                {data.invitations.map((invitation) => (
                  <div key={invitation.id} className="p-row p-row--wrap" style={{ gap: 12 }}>
                    <PersonCell name={invitation.fullName} meta={invitation.email} />
                    <Badge toneName={invitation.role === 'Admin' ? 'blue' : 'gray'}>{invitation.role}</Badge>
                    <span className="p-xs p-muted" style={{ flex: 1 }}>expiră {formatDate(invitation.expiresAtUtc)}</span>
                    {(invitation.role === 'Contabil' || data.canInviteAdmins) && (
                      <Button size="sm" variant="danger" onClick={() => void run(() => staffService.revoke(invitation.id), 'Invitația a fost retrasă.')}>
                        Retrage
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </PanelCard>
          )}
        </div>

        <PanelCard title="Invită în echipă">
          <form onSubmit={invite} noValidate className="p-stack" style={{ gap: 12 }}>
            <Field label="Nume complet">
              <Input value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={busy} />
            </Field>
            <Field label="Email">
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />
            </Field>
            {data?.canInviteAdmins && (
              <Field label="Rol">
                <Select
                  value={role}
                  onValueChange={(value) => setRole(value as StaffRole)}
                  disabled={busy}
                  options={[
                    { value: 'Contabil', label: 'Contabil' },
                    { value: 'Admin', label: 'Admin' },
                  ]}
                  aria-label="Rol"
                />
              </Field>
            )}
            <Button variant="primary" type="submit" block loading={busy} disabled={!fullName.trim() || !email.trim()}>
              Trimite invitația
            </Button>
          </form>
        </PanelCard>
      </div>
    </div>
  )
}
