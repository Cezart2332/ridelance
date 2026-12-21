import { useState } from 'react'
import { LuPlus, LuUsers } from 'react-icons/lu'

import { OwnerAvatar } from '../../../common/OwnerAvatar'
import { Badge, Button, Card, Dialog, Field, Input, Note, Page, PageHeader, Select } from '../../pfa-ui'
import { IS_SAMPLE } from '../data/sampleMode'
import { TEAM_ROLES, newId, updateWorkspace, useWorkspace, type TeamMember } from '../data/workspace'
import { SrlTabs } from '../PageTabs'
import { SoonPage } from '../parts'

const TITLE = 'Cont și preferințe'

export function SrlTeamPage() {
  return IS_SAMPLE ? <TeamPage /> : <SoonPage title={TITLE} icon={LuUsers} tabs={<SrlTabs group="account" />} />
}

function TeamPage() {
  const { team } = useWorkspace()
  const [editing, setEditing] = useState<TeamMember | null>(null)
  return (
    <Page>
      <PageHeader title={TITLE} />
      <SrlTabs group="account" />
      <Card
        title="Echipă"
        bare
        aside={<Button size="sm" icon={LuPlus} onClick={() => setEditing({ id: newId(), name: '', email: '', role: TEAM_ROLES[1] })}>Membru</Button>}
      >
        <ul className="p-list">
          {team.map((member) => (
            <li key={member.id}>
              <OwnerAvatar name={member.name} size={34} />
              <span className="p-item__main">
                <span className="p-item__title p-ellipsis" style={{ display: 'block' }}>{member.name}</span>
                <span className="p-item__sub p-ellipsis" style={{ display: 'block' }}>{member.email}</span>
              </span>
              <span className="p-item__end">
                <Badge tone={member.role === TEAM_ROLES[0] ? 'accent' : 'neutral'}>{member.role}</Badge>
                <Button size="sm" onClick={() => setEditing(member)}>Editează</Button>
              </span>
            </li>
          ))}
        </ul>
      </Card>
      {editing && <MemberForm key={editing.id} member={editing} team={team} onClose={() => setEditing(null)} />}
    </Page>
  )
}

function MemberForm({ member, team, onClose }: { member: TeamMember; team: TeamMember[]; onClose: () => void }) {
  const [draft, setDraft] = useState(member)
  const [error, setError] = useState<string | null>(null)
  const exists = team.some((entry) => entry.id === member.id)
  const lastAdmin = member.role === TEAM_ROLES[0] && team.filter((entry) => entry.role === TEAM_ROLES[0]).length === 1

  const save = () => {
    if (!draft.name.trim() || !/^\S+@\S+\.\S+$/.test(draft.email)) return setError('Completează numele și un e-mail valid.')
    if (lastAdmin && exists && draft.role !== TEAM_ROLES[0]) return setError('Firma are nevoie de cel puțin un administrator.')
    updateWorkspace((current) => ({ team: exists ? current.team.map((entry) => (entry.id === draft.id ? draft : entry)) : [...current.team, draft] }))
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={exists ? member.name : 'Membru nou'}
      width={420}
      onSubmit={save}
      footer={
        <>
          {exists && !lastAdmin && (
            <Button
              variant="danger"
              style={{ marginRight: 'auto' }}
              onClick={() => {
                updateWorkspace((current) => ({ team: current.team.filter((entry) => entry.id !== member.id) }))
                onClose()
              }}
            >
              Scoate
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Renunță</Button>
          <Button variant="primary" type="submit">Salvează</Button>
        </>
      }
    >
      {error && <Note tone="neg">{error}</Note>}
      <Field label="Nume"><Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
      <Field label="E-mail"><Input type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></Field>
      <Field label="Rol">
        <Select aria-label="Rol" value={draft.role} onValueChange={(role) => setDraft({ ...draft, role })} options={TEAM_ROLES.map((role) => ({ value: role, label: role }))} />
      </Field>
    </Dialog>
  )
}
