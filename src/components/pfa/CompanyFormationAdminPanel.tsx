import { LuDownload, LuEye, LuRotateCcw } from 'react-icons/lu'
import { isAxiosError } from 'axios'
import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { Badge, Button, Dialog, Field, Note, Textarea } from '../dashboard/pfa-ui'
import {
  companyFormationService,
  type AdminCompanyFormation,
  type Adresa,
  type PersoanaFizica,
} from '../../services/companyFormation.service'
import { getErrorMessage } from '../../utils/errorHandler'
import { openDocument } from '../common/documentViewerBus'

const STATUS_LABELS: Record<string, string> = {
  Draft: 'În completare',
  Submitted: 'Trimis',
  InReviewConsulto: 'La Consulto',
  InfoRequested: 'Corecturi cerute',
  Approved: 'Aprobat',
  Rejected: 'Respins',
}

function formatAddress(a: Adresa): string {
  const parts = [
    a.strada && `Str. ${a.strada}`,
    a.numar && `nr. ${a.numar}`,
    a.bloc && `bl. ${a.bloc}`,
    a.scara && `sc. ${a.scara}`,
    a.etaj && `et. ${a.etaj}`,
    a.apartament && `ap. ${a.apartament}`,
    a.localitate,
    a.judet && `jud. ${a.judet}`,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : '—'
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="p-obfact p-obfact--compact">
      <span className="p-obfact__label">{label}</span>
      <div className="p-obfact__value">{value}</div>
    </div>
  )
}

/** O persoană din dosar, cu CNP-ul mascat până când operatorul cere explicit valoarea. */
function PersonBlock({
  title,
  persoana,
  revealed,
  onReveal,
  busy,
}: {
  title: string
  persoana: PersoanaFizica
  revealed: string | null
  onReveal: () => void
  busy: boolean
}) {
  return (
    <div className="p-obfacts">
      <h3 className="p-cfsub">{title}</h3>
      <Row label="Nume" value={`${persoana.nume ?? '—'} ${persoana.prenume ?? ''}`.trim()} />
      <Row
        label="CNP"
        value={
          <span className="p-row p-row--wrap" style={{ gap: 10 }}>
            <span className="p-num">{revealed ?? persoana.cnpMasked ?? '—'}</span>
            {revealed === null && persoana.cnpMasked && (
              <Button size="sm" variant="ghost" icon={LuEye} loading={busy} disabled={busy} onClick={onReveal}>
                Dezvăluie
              </Button>
            )}
          </span>
        }
      />
      <Row
        label="Act de identitate"
        value={[persoana.tipAct, persoana.serieAct, persoana.numarAct].filter(Boolean).join(' ')}
      />
      <Row label="Autoritate emitentă" value={persoana.autoritateEmitenta ?? '—'} />
      <Row
        label="Valabilitate"
        value={[persoana.dataEmiterii, persoana.dataExpirarii].filter(Boolean).join(' → ') || '—'}
      />
      <Row label="Domiciliu" value={formatAddress(persoana.domiciliu)} />
    </div>
  )
}

/**
 * Dosarul de înființare în fișa PFA din admin. Apare doar pentru ramura „Nu am PFA" — pentru
 * restul clienților nu există dosar și panoul nu se randează deloc.
 */
export function CompanyFormationAdminPanel({ pfaId }: { pfaId: string }) {
  // Se montează cu `key={pfa.id}` în fișa PFA, deci starea locală (inclusiv CNP-urile
  // dezvăluite) nu trece niciodată de la un client la altul.
  const [data, setData] = useState<AdminCompanyFormation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  /** CNP-urile dezvăluite în sesiunea curentă, cheie = id proprietar sau „solicitant". */
  const [revealed, setRevealed] = useState<Record<string, string>>({})

  const [reasonOpen, setReasonOpen] = useState(false)
  const [reason, setReason] = useState('')

  const load = useCallback(async () => {
    try {
      const next = await companyFormationService.getAdminView(pfaId)
      setData(next)
      setError(null)
    } catch (err) {
      // 404 înseamnă că acest client nu e pe ramura „Nu am PFA" — nu e o eroare de afișat.
      if (isAxiosError(err) && err.response?.status === 404) {
        setData(null)
        setError(null)
      } else {
        setError(getErrorMessage(err, 'Nu am putut încărca dosarul de înființare.'))
      }
    }
  }, [pfaId])

  useEffect(() => {
    // Regula nu distinge o încărcare la montare de un setState sincron; aici tot ce scrie
    // starea rulează după răspunsul serverului.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  // Cât timp nu știm nimic, panoul nu ocupă loc: n-are ce încărca vizibil.
  if (!data && !error) return null

  const reveal = async (key: string, ownerId: string | null) => {
    setBusy(key)
    try {
      const cnp = await companyFormationService.revealCnp(pfaId, ownerId)
      setRevealed((current) => ({ ...current, [key]: cnp }))
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut dezvălui CNP-ul.'))
    } finally {
      setBusy(null)
    }
  }

  const sendOwnerConsent = async (ownerId: string) => {
    setBusy(`consent-${ownerId}`)
    try {
      await companyFormationService.sendOwnerConsent(pfaId, ownerId)
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut trimite acordul.'))
    } finally {
      setBusy(null)
    }
  }

  const exportPackage = async () => {
    setBusy('export')
    try {
      const blob = await companyFormationService.exportPackage(pfaId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `infiintare-${pfaId}.zip`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut genera pachetul.'))
    } finally {
      setBusy(null)
    }
  }

  const requestInfo = async () => {
    setBusy('request-info')
    try {
      setData(await companyFormationService.requestInfo(pfaId, reason))
      setReasonOpen(false)
      setReason('')
    } catch (err) {
      setError(getErrorMessage(err, 'Nu am putut redeschide dosarul.'))
    } finally {
      setBusy(null)
    }
  }

  const dosar = data?.dosar
  const audit = data?.signatureAudit ?? null

  return (
    <section className="p-card p-cform">
      <div className="p-row p-row--between" style={{ gap: 16, marginBottom: 16 }}>
        <h2 className="p-card__title">Dosar de înființare</h2>
        {dosar && <Badge>{STATUS_LABELS[dosar.status] ?? dosar.status}</Badge>}
      </div>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <Note tone="neg" title={error} />
        </div>
      )}

      {dosar && (
        <div className="p-cform__body">
          {dosar.adminNote && <Note tone="warn" title={`Corecturi cerute: ${dosar.adminNote}`} />}

          <PersonBlock
            title="Solicitant"
            persoana={dosar.solicitant}
            revealed={revealed.solicitant ?? null}
            onReveal={() => void reveal('solicitant', null)}
            busy={busy === 'solicitant'}
          />

          {dosar.owners.map((owner, index) => (
            <div key={owner.id} className="p-obfacts">
              <PersonBlock
                title={`Proprietar ${index + 1}`}
                persoana={owner.persoana}
                revealed={revealed[owner.id] ?? null}
                onReveal={() => void reveal(owner.id, owner.id)}
                busy={busy === owner.id}
              />
              <Row label="Email" value={owner.email || '—'} />
              <Row
                label="Acord proprietar"
                value={
                  <span className="p-row p-row--wrap" style={{ gap: 10 }}>
                    <span>
                      {owner.consentSignedAtUtc
                        ? `Semnat ${new Date(owner.consentSignedAtUtc).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' })}`
                        : owner.consentSentAtUtc
                          ? `Trimis ${new Date(owner.consentSentAtUtc).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' })}`
                          : 'Netrimis'}
                    </span>
                    {owner.consentSignatureDocumentId && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={LuEye}
                        onClick={() => openDocument(owner.consentSignatureDocumentId!, `semnatura-proprietar-${index + 1}.png`)}
                      >
                        Semnătura
                      </Button>
                    )}
                    {!owner.consentSignedAtUtc && owner.email && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={LuRotateCcw}
                        loading={busy === `consent-${owner.id}`}
                        onClick={() => void sendOwnerConsent(owner.id)}
                        disabled={busy !== null}
                      >
                        {owner.consentSentAtUtc ? 'Retrimite acordul' : 'Trimite acordul'}
                      </Button>
                    )}
                  </span>
                }
              />
            </div>
          ))}

          <div className="p-obfacts">
            <h3 className="p-cfsub">Sediu social</h3>
            <Row
              label="Tip"
              value={
                dosar.office.type === 'ConsultoProvided'
                  ? 'Adresă Consulto'
                  : dosar.office.type === 'Own'
                    ? 'Adresă proprie'
                    : '—'
              }
            />
            {dosar.office.type === 'Own' && (
              <>
                <Row label="Adresă" value={formatAddress(dosar.office.adresa)} />
                <Row label="Solicitantul e proprietar" value={dosar.office.isOwner ? 'Da' : 'Nu'} />
              </>
            )}
          </div>

          {audit && (
            <div className="p-obfacts">
              <h3 className="p-cfsub">Semnătură</h3>
              <Row label="Semnat la" value={new Date(audit.signedAtUtc).toLocaleString('ro-RO')} />
              <Row label="Adresă IP" value={audit.ipAddress ?? '—'} />
              <Row
                label="Dispozitiv"
                value={[audit.deviceType, audit.os, audit.browser].filter(Boolean).join(' · ') || '—'}
              />
              <Row label="Hash payload" value={audit.payloadHash} />
              <Row label="Declarații acceptate" value={`${data?.consents.length ?? 0} din 5`} />
            </div>
          )}

          <div className="p-row p-row--wrap" style={{ gap: 8 }}>
            <Button icon={LuDownload} onClick={() => void exportPackage()} disabled={busy !== null || audit === null} loading={busy === 'export'}>
              Export pentru Consulto
            </Button>
            <Button icon={LuRotateCcw} onClick={() => setReasonOpen(true)} disabled={busy !== null || dosar.status === 'Draft'}>
              Cere corecturi
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={reasonOpen}
        onClose={() => setReasonOpen(false)}
        title="Cere corecturi"
        width={520}
        onSubmit={() => void requestInfo()}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReasonOpen(false)}>
              Renunță
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={reason.trim().length === 0 || busy === 'request-info'}
              loading={busy === 'request-info'}
            >
              Redeschide dosarul
            </Button>
          </>
        }
      >
        <div className="p-stack" style={{ gap: 14 }}>
          <Note tone="warn" title="Consimțămintele și semnătura se șterg." />
          <Field label="Ce trebuie corectat" htmlFor="cf-reason">
            <Textarea id="cf-reason" autoFocus rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </section>
  )
}
