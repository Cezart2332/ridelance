import { useCallback, useEffect, useState } from 'react'

import { LuCircleAlert, LuFileUp, LuLandmark, LuShieldCheck, LuUnlink } from 'react-icons/lu'

import { BankActivityPanel } from '../../banking/BankActivityPanel'
import { BankConnectPanel } from '../../banking/BankConnectPanel'
import { Badge, Button, Card, Dialog, IconButton, Loading, Note, useToast } from '../pfa-ui'
import { PageHeader } from '../ui'
import { bankService, type BankConnectionDto } from '../../../services/bank.service'

const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'

interface BankTabProps {
  onNavigate?: (section: string) => void
}

export function BankTab({ onNavigate }: BankTabProps) {

  const [loading, setLoading] = useState(true)
  const [connection, setConnection] = useState<BankConnectionDto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  const loadConnection = useCallback(async () => {
    try {
      const data = await bankService.getConnection()
      setConnection(data)
      setError(null)
      return data
    } catch {
      setError('Nu s-a putut încărca starea conexiunii bancare.')
      return null
    }
  }, [])

  // Providerul nu ne întoarce nimic după conectare: linkul se termină la el. Deci starea o
  // aflăm întrebând, iar întrebarea e chiar cea care declanșează revendicarea pe server.
  useEffect(() => {
    let cancelled = false

    bankService
      .getConnection()
      .then((data) => {
        if (cancelled) return
        setConnection(data)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('Nu s-a putut încărca starea conexiunii bancare.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const isLinked = connection?.status === 'Linked'

  const handleDisconnect = async () => {
    setConfirmDisconnect(false)
    try {
      await bankService.disconnect()
      toast('Banca a fost deconectată.', 'success')
      await loadConnection()
    } catch {
      toast('Deconectarea nu a reușit. Încearcă din nou.', 'error')
    }
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) return <Loading label="Se încarcă…" />

  return (
    <div className="p-stack p-srlpage" style={{ gap: 20 }}>
      <PageHeader title="Banca" />

      {error && <Note tone="neg">{error}</Note>}

      {/*
        Reconectarea, când acordul a expirat sau sincronizarea a eșuat. Băncile cer reautorizare
        la câteva luni, deci ăsta nu e un caz de excepție, ci ceva ce fiecare utilizator va vedea.
      */}
      {connection && (connection.status === 'Expired' || connection.status === 'Error') && (
        <Note tone="warn" icon={LuCircleAlert}>
          {connection.status === 'Expired'
            ? `Acordul pentru ${connection.institutionName} a expirat. Alege banca mai jos ca să reiei sincronizarea.`
            : connection.errorMessage ?? 'Sincronizarea nu a mai reușit. Reconectează contul.'}
        </Note>
      )}

      {!isLinked && (
        <>
          <BankConnectPanel connection={connection} onRefresh={loadConnection} onNotify={(message) => toast(message)} />

          <div className="p-row p-small p-muted" style={{ gap: 8, padding: '0 4px' }}>
            <LuFileUp aria-hidden style={{ width: 18, height: 18, color: 'var(--ink-3)' }} />
            <span>
              Preferi varianta manuală?{' '}
              <button type="button" className="p-btn p-btn--link" onClick={() => onNavigate?.('documents')}>
                Încarcă extrasul de cont din Documente
              </button>
            </span>
          </div>
        </>
      )}

      {/* Conectat: card conexiune + tranzacții */}
      {isLinked && connection && (
        <>
          <Card>
            <div className="p-bankconn">
              <div className="p-row" style={{ gap: 12, minWidth: 0 }}>
                {connection.institutionLogo ? (
                  <img src={connection.institutionLogo} alt="" className="p-bankconn__logo" />
                ) : (
                  <span className="p-bankconn__logo p-bankconn__logo--icon">
                    <LuLandmark aria-hidden />
                  </span>
                )}
                <div style={{ minWidth: 0 }}>
                  <div className="p-row" style={{ gap: 8 }}>
                    <strong style={{ fontSize: 16 }}>{connection.institutionName}</strong>
                    <Badge tone="pos" icon={LuShieldCheck}>
                      Conectat
                    </Badge>
                  </div>
                  <div className="p-xs p-muted">
                    {connection.accounts.map((a) => a.iban ?? 'Cont bancar').join(' · ') || 'Cont bancar'}
                    {' · '}Consimțământ valabil până la {formatDate(connection.consentExpiresAtUtc)}
                  </div>
                  <div className="p-xs p-subtle">
                    Ultima sincronizare:{' '}
                    {connection.lastSyncedAtUtc ? new Date(connection.lastSyncedAtUtc).toLocaleString('ro-RO') : 'în curs…'}
                  </div>
                </div>
              </div>
              <IconButton outline icon={LuUnlink} label="Deconectează banca" onClick={() => setConfirmDisconnect(true)} />
            </div>
          </Card>

          <BankActivityPanel />
        </>
      )}

      {/* Dialog deconectare */}
      <Dialog
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        width={440}
        title="Deconectezi banca?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDisconnect(false)}>
              Anulează
            </Button>
            <Button variant="danger" onClick={handleDisconnect}>
              Deconectează
            </Button>
          </>
        }
      >
        <p className="p-small p-muted" style={{ margin: 0 }}>
          Sincronizarea automată se oprește, iar contabilul nu mai vede mișcările noi din cont. Tranzacțiile vechi rămân păstrate.
        </p>
      </Dialog>
    </div>
  )
}
