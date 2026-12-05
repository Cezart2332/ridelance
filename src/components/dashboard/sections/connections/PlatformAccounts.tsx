import { useEffect, useState } from 'react'

import { pfaService, type PfaPlatformAccount } from '../../../../services/pfa.service'
import { userService, type DashboardSummary } from '../../../../services/user.service'
import { Button, Card, Field, Input, Skeleton, Status, useToast } from '../../pfa-ui'

type Provider = 'Uber' | 'Bolt'
type DriverDraft = { email: string; phone: string; fullName: string }

/**
 * Contul de șofer (al clientului, editabil) și contul de flotă (creat de RIDElance, doar de citit)
 * pentru o platformă. Salvarea face upsert pe (provider, kind): Bolt nu atinge contul Uber.
 */
export function PlatformAccounts({ provider }: { provider: Provider }) {
  const toast = useToast()
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState<DriverDraft>({ email: '', phone: '', fullName: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    userService
      .getDashboardSummary()
      .then((data) => {
        if (cancelled) return
        setSummary(data)
        const account = data?.fiscalSettings?.platformAccounts.find((a) => a.provider === provider && a.kind === 'Driver')
        // Câmpurile `driver*`: pe același rând stau și credențialele contului de flotă.
        setDraft({ email: account?.driverEmail ?? '', phone: account?.driverPhone ?? '', fullName: account?.driverFullName ?? '' })
      })
      .catch(console.error)
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [provider])

  const find = (kind: 'Driver' | 'Fleet'): PfaPlatformAccount | undefined => summary?.fiscalSettings?.platformAccounts.find((a) => a.provider === provider && a.kind === kind)

  const save = async () => {
    if (!summary?.pfaRegistrationId) return
    setSaving(true)
    try {
      const updated = await pfaService.updatePlatformAccounts(summary.pfaRegistrationId, [
        { provider, kind: 'Driver', email: draft.email, phone: draft.phone, fullName: draft.fullName, status: 'Configured' },
      ])
      setSummary((current) => (current && current.fiscalSettings ? { ...current, fiscalSettings: { ...current.fiscalSettings, platformAccounts: updated } } : current))
      toast(`Contul de șofer ${provider} a fost salvat.`, 'success')
    } catch {
      toast(`Contul de șofer ${provider} nu a putut fi salvat.`, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-grid p-grid--2">
        <Skeleton h={260} r={14} />
        <Skeleton h={260} r={14} />
      </div>
    )
  }

  const driver = find('Driver')
  // Contul de flotă are rândul lui doar când l-a creat un operator; altfel se citește din linia Driver.
  const fleet = find('Fleet') ?? driver
  const consent = summary?.fiscalSettings?.fleetConsent
  const fleetStatus = !fleet ? 'Neconfigurat' : fleet.kind === 'Driver' || fleet.status === 'Configured' ? 'Configurat' : fleet.status === 'InProgress' ? 'În curs' : 'Neconfigurat'

  return (
    <div className="p-grid p-grid--2">
      <Card
        title={`Cont șofer ${provider}`}
        aside={<Status tone={driver?.driverEmail ? 'pos' : 'neutral'}>{driver?.driverEmail ? 'Completat' : 'Necompletat'}</Status>}
        footer={
          <Button variant="primary" size="sm" loading={saving} disabled={!summary?.pfaRegistrationId} onClick={() => void save()}>
            Salvează
          </Button>
        }
      >
        <div className="p-stack p-stack--sm">
          <Field label="Email">
            <Input type="email" value={draft.email} onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))} />
          </Field>
          <div className="p-fields">
            <Field label="Telefon">
              <Input type="tel" value={draft.phone} onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))} />
            </Field>
            <Field label="Nume și prenume">
              <Input value={draft.fullName} onChange={(e) => setDraft((prev) => ({ ...prev, fullName: e.target.value }))} />
            </Field>
          </div>
        </div>
      </Card>

      <Card title={`Cont ${provider} Fleet`} aside={<Status tone={fleetStatus === 'Configurat' ? 'pos' : 'neutral'}>{fleetStatus}</Status>}>
        <dl className="p-kv">
          <dt>Email</dt>
          <dd>{fleet?.email ?? '—'}</dd>
          <dt>Telefon</dt>
          <dd>{fleet?.phone ?? '—'}</dd>
          <dt>Permisiune flotă</dt>
          <dd>{consent?.fleetAccountsAccepted ? 'Acceptată' : 'Neacceptată'}</dd>
          {provider === 'Bolt' && (
            <>
              <dt>Bolt Fleet API</dt>
              <dd>{consent?.boltApiAccepted ? 'Acceptat' : 'Neacceptat'}</dd>
            </>
          )}
        </dl>
      </Card>
    </div>
  )
}
