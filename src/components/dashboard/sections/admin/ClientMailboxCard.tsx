import { useCallback, useEffect, useState } from 'react'
import { LuCheck, LuCopy } from 'react-icons/lu'

import {
  clientMailboxService,
  MAILBOX_SERVERS,
  type ClientMailbox,
  type ClientMailboxStatus,
  type MailboxUsage,
  type OpsCredentials,
} from '../../../../services/clientMailbox.service'
import { documentService } from '../../../../services/document.service'
import { getErrorMessage } from '../../../../utils/errorHandler'
import { Badge, Button, Dialog, IconButton, Note, Spinner, type Tone } from '../../pfa-ui'

const STATUS: Record<ClientMailboxStatus, { label: string; tone: Tone }> = {
  NotCreated: { label: 'Necreat', tone: 'neutral' },
  Creating: { label: 'Se creează', tone: 'accent' },
  Active: { label: 'Activ', tone: 'pos' },
  Failed: { label: 'Eșuat', tone: 'neg' },
  Transferred: { label: 'Predat clientului', tone: 'neutral' },
}

/** Cât timp e în coadă, întrebăm din nou: crearea o face un job, la câteva zeci de secunde. */
const POLL_MS = 5000

function CopyValue({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="p-copyrow">
      <span className="p-copyrow__label">{label}</span>
      <div className="p-row" style={{ gap: 4, minWidth: 0 }}>
        <span className="p-copyrow__value" style={mono ? { fontFamily: 'ui-monospace, monospace' } : undefined}>
          {value}
        </span>
        <IconButton size="sm" icon={copied ? LuCheck : LuCopy} label={copied ? 'Copiat' : `Copiază ${label.toLowerCase()}`} onClick={() => void copy()} />
      </div>
    </div>
  )
}

/**
 * „Email operațional” (spec faza 2): adresa clientului pe pfa.ridelance.ro, cu identitatea prin
 * care intră agentul RIDElance. Parola identității apare doar la cerere, iar fiecare afișare se
 * scrie în jurnal; parola clientului nu apare niciodată aici.
 */
export function ClientMailboxCard({
  pfaId,
  onSnackbar,
}: {
  pfaId: string
  onSnackbar: (message: string, severity: 'success' | 'error') => void
}) {
  const [mailbox, setMailbox] = useState<ClientMailbox | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [credentials, setCredentials] = useState<OpsCredentials | null>(null)
  const [confirmTransfer, setConfirmTransfer] = useState(false)
  const [usage, setUsage] = useState<MailboxUsage | null>(null)

  const load = useCallback(
    () =>
      clientMailboxService
        .get(pfaId)
        .then((loaded) => {
          setMailbox(loaded)
          setLoadError(false)
        })
        .catch(() => setLoadError(true)),
    [pfaId],
  )

  useEffect(() => {
    void load()
  }, [load])

  const creating = mailbox?.status === 'Creating'
  useEffect(() => {
    if (!creating) return undefined
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [creating, load])

  const run = async <T,>(action: () => Promise<T>, apply: (result: T) => void, success?: string) => {
    setBusy(true)
    try {
      apply(await action())
      if (success) onSnackbar(success, 'success')
    } catch (err) {
      onSnackbar(getErrorMessage(err, 'Nu am putut face operația. Încearcă din nou.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (loadError) return <Note tone="warn">Nu am putut încărca emailul operațional.</Note>
  if (!mailbox) return <Spinner size="sm" />

  const status = STATUS[mailbox.status]
  const active = mailbox.status === 'Active'

  return (
    <div>
      <div className="p-row p-row--wrap" style={{ gap: 8, marginBottom: 8 }}>
        <strong>Email operațional</strong>
        <Badge tone={status.tone}>{status.label}</Badge>
        {creating && <Spinner size="sm" />}
      </div>

      {mailbox.address && <CopyValue label="Adresa clientului" value={mailbox.address} />}
      {mailbox.status === 'Failed' && mailbox.lastError && (
        <div style={{ margin: '8px 0' }}>
          <Note tone="neg">{mailbox.lastError}</Note>
        </div>
      )}

      {active && credentials && (
        <div className="p-mailbox-creds">
          <div className="p-small" style={{ fontWeight: 700, marginBottom: 4 }}>
            Configurare Thunderbird
          </div>
          <CopyValue label="Utilizator" value={credentials.address} />
          <CopyValue label="Parola" value={credentials.password} mono />
          <CopyValue label="IMAP" value={`${MAILBOX_SERVERS.imap.host} · port ${MAILBOX_SERVERS.imap.port} · ${MAILBOX_SERVERS.imap.security}`} />
          <CopyValue label="SMTP" value={`${MAILBOX_SERVERS.smtp.host} · port ${MAILBOX_SERVERS.smtp.port} · ${MAILBOX_SERVERS.smtp.security}`} />
        </div>
      )}

      {usage && (
        <div style={{ marginTop: 8 }}>
          <Note
            tone={usage.alert ? 'warn' : 'accent'}
            actions={
              <Button size="sm" variant="ghost" onClick={() => setUsage(null)}>
                Închide
              </Button>
            }
          >
            Azi pe domeniu: {usage.incomingToday}/{usage.incomingLimit} primite · {usage.outgoingToday}/{usage.outgoingLimit} trimise ·{' '}
            {usage.storageGb.toLocaleString('ro-RO')} GB{usage.alert ? ' — peste 80% din limită, e timpul de upgrade.' : ''}
          </Note>
        </div>
      )}

      <div className="p-row p-row--wrap" style={{ gap: 8, marginTop: 12 }}>
        {(mailbox.status === 'NotCreated' || mailbox.status === 'Failed') && (
          <Button variant="primary" size="sm" disabled={busy} onClick={() => void run(() => clientMailboxService.request(pfaId), setMailbox)}>
            {mailbox.status === 'Failed' ? 'Reîncearcă' : 'Creează email operațional'}
          </Button>
        )}
        {active && !credentials && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => clientMailboxService.revealCredentials(pfaId), setCredentials)}>
            Afișează credențiale RIDElance
          </Button>
        )}
        {active && (
          <Button variant="ghost" size="sm" className="p-neg" disabled={busy} onClick={() => setConfirmTransfer(true)}>
            Predare email (offboarding)
          </Button>
        )}
        {mailbox.handoverDocumentId && (
          <Button variant="secondary" size="sm" onClick={() => void documentService.downloadAndSave(mailbox.handoverDocumentId!, 'Predare_email.pdf')}>
            Document „Predare email”
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(() => clientMailboxService.usage(), setUsage)}>
          Consum domeniu
        </Button>
      </div>

      <Dialog
        open={confirmTransfer}
        onClose={() => setConfirmTransfer(false)}
        width={440}
        title="Predai emailul clientului?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmTransfer(false)}>
              Renunță
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                setConfirmTransfer(false)
                void run(
                  () => clientMailboxService.transfer(pfaId),
                  (next) => {
                    setMailbox(next)
                    setCredentials(null)
                  },
                  'Emailul a fost predat. Documentul „Predare email” intră în pachetul de predare.',
                )
              }}
            >
              Predă emailul
            </Button>
          </>
        }
      >
        <p className="p-small" style={{ margin: 0 }}>
          Parola mailbox-ului se schimbă, accesul RIDElance se șterge și se generează documentul „Predare email”. Nu se poate anula.
        </p>
      </Dialog>
    </div>
  )
}
