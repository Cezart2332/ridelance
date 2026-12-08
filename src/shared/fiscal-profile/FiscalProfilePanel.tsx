import { useEffect, useState } from 'react'

import { Badge, Button, Note, Spinner } from '../../components/dashboard/pfa-ui'
import '../accounting/ui/accounting.css'

import {
  FISCAL_PROFILE_CHANGED,
  currentTaxYear,
  fiscalProfileService,
  type DataCorrection,
  type FiscalProfile,
  type FiscalProfileMode,
  type FiscalProfileStatus,
} from '../../services/fiscalProfile.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { FiscalProfileForm } from './FiscalProfileForm'
import { FiscalProfileHistoryDialog } from './FiscalProfileHistoryDialog'
import { ROLE_LABEL, STATUS_LABEL, situationLabel } from './schema'

export function FiscalProfileStatusChip({ status }: { status: FiscalProfileStatus }) {
  return (
    <Badge tone={status === 'COMPLETED' ? 'accent' : 'neutral'}>{STATUS_LABEL[status]}</Badge>
  )
}

interface Props {
  mode: FiscalProfileMode
  pfaId?: string
  /** PFA-ul folosește formularul comun al dashboardului, nu unul propriu. */
  onOpenForm?: () => void
  onOpenHistory?: () => void
  /** Profilul deja încărcat (PFA). Fără el, panoul îl încarcă singur. */
  profile?: FiscalProfile | null
}

/**
 * Starea profilului fiscal și acțiunile lui: completează / continuă / editează și istoricul. Aceeași
 * fișă în Contabilitate → Profil fiscal (PFA), în fișa PFA din admin și în fișa clientului la contabil.
 */
export function FiscalProfilePanel({ mode, pfaId, onOpenForm, onOpenHistory, profile: external }: Props) {
  const taxYear = currentTaxYear()
  const isStaff = mode !== 'pfa'
  const [own, setOwn] = useState<FiscalProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [resolving, setResolving] = useState<string | null>(null)

  const [reloadToken, setReloadToken] = useState(0)
  const selfLoading = external === undefined

  useEffect(() => {
    if (!selfLoading) return undefined
    let cancelled = false
    fiscalProfileService
      .get(mode, taxYear, pfaId)
      .then((loaded) => {
        if (cancelled) return
        setOwn(loaded)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getErrorMessage(err, 'Nu am putut încărca profilul fiscal.'))
      })
    return () => {
      cancelled = true
    }
  }, [selfLoading, mode, taxYear, pfaId, reloadToken])

  // Profilul salvat din altă parte (formular, datele contabilului): revizia e nouă, se recitește.
  useEffect(() => {
    if (!selfLoading) return undefined
    const reload = () => setReloadToken((t) => t + 1)
    window.addEventListener(FISCAL_PROFILE_CHANGED, reload)
    return () => window.removeEventListener(FISCAL_PROFILE_CHANGED, reload)
  }, [selfLoading])

  const profile = external !== undefined ? external : own

  const resolve = async (correction: DataCorrection) => {
    if (mode === 'pfa') return
    setResolving(correction.id)
    try {
      await fiscalProfileService.resolveCorrection(mode, correction.id)
      setReloadToken((token) => token + 1)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut închide cererea.'))
    } finally {
      setResolving(null)
    }
  }

  const openForm = onOpenForm ?? (() => setFormOpen(true))
  const openHistory = onOpenHistory ?? (() => setHistoryOpen(true))

  const primaryLabel = profile?.status === 'COMPLETED' ? 'Schimbă situația' : 'Alege situația'

  const openCorrections = profile?.corrections.filter((c) => c.state === 'Open') ?? []

  return (
    <section className="ac-fp" aria-labelledby="fp-panel-title" data-testid="fiscal-profile-panel">
      <div className="ac-fp__head">
        <div style={{ minWidth: 0 }}>
          <div className="ac-fp__title">
            <h2 id="fp-panel-title">Profil fiscal {taxYear}</h2>
            {profile && <FiscalProfileStatusChip status={profile.status} />}
          </div>
          {profile && profile.status === 'COMPLETED' && (
            <p className="ac-fp__situation" data-testid="fiscal-situation">
              {situationLabel(profile.answers)}
            </p>
          )}
          {profile && profile.status !== 'NOT_STARTED' && (
            <p className="ac-fp__meta">
              {`Ultima modificare: ${new Date(profile.updatedAtUtc).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' })}${
                profile.lastChangedBy ? ` · ${profile.lastChangedBy.name} (${ROLE_LABEL[profile.lastChangedBy.role]})` : ''
              }`}
            </p>
          )}
        </div>
        <div className="ac-row" style={{ flexShrink: 0 }}>
          <Button onClick={openHistory} disabled={!profile}>
            Istoric
          </Button>
          <Button variant="primary" onClick={openForm} disabled={!profile}>
            {primaryLabel}
          </Button>
        </div>
      </div>

      {!profile && !error && (
        <div className="ac-loading" style={{ padding: '16px 0' }}>
          <Spinner />
        </div>
      )}
      {error && (
        <div style={{ marginTop: 16 }}>
          <Note tone="neg">{error}</Note>
        </div>
      )}

      {isStaff && openCorrections.length > 0 && (
        <div className="ac-stack ac-stack--sm" style={{ marginTop: 16 }}>
          <h3 className="ac-subtitle">Cereri de corectare deschise</h3>
          {openCorrections.map((correction) => (
            <div key={correction.id} className="ac-fp__corr">
              <div style={{ minWidth: 0 }}>
                <span className="ac-name" style={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>
                  {correction.details}
                </span>
                <span className="ac-caption">
                  {correction.fields} · {new Date(correction.createdAtUtc).toLocaleDateString('ro-RO')}
                </span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => void resolve(correction)} disabled={resolving === correction.id}>
                Marchează rezolvată
              </Button>
            </div>
          ))}
        </div>
      )}

      {!onOpenForm && (
        <FiscalProfileForm
          open={formOpen}
          mode={mode}
          taxYear={taxYear}
          pfaId={pfaId}
          onClose={() => setFormOpen(false)}
          onSaved={(saved) => setOwn(saved)}
        />
      )}
      {!onOpenHistory && (
        <FiscalProfileHistoryDialog
          open={historyOpen}
          mode={mode}
          taxYear={taxYear}
          pfaId={pfaId}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </section>
  )
}
