import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  bankService,
  type BankConnectionDto,
} from '../../../services/bank.service'
import { BankConnectPanel } from '../../banking/BankConnectPanel'
import { BCR_ONBOARDING_URL } from '../../../data/partners'
import { readBcrDiscountIntent } from '../../../data/bcrDiscount'
import { AutoContinue } from '../AutoContinue'
import { Button, Dialog, Note } from '../../dashboard/pfa-ui'
import type {
  FleetInput,
  FleetState,
} from '../../../services/fleetOnboarding.service'

interface Props {
  state: FleetState
  busy: boolean
  save: (input: FleetInput) => Promise<boolean>
  refresh: () => Promise<void>
}

/**
 * „Nu” la contul bancar: pasul nu se poate termina, deci oferta apare într-un popup,
 * cu trecerea mai departe fără cont. Închis, omul rămâne pe întrebare.
 */
function NoAccountDialog({
  open,
  title,
  busy,
  onClose,
  onLater,
  children,
}: {
  open: boolean
  title: string
  busy: boolean
  onClose: () => void
  onLater: () => void
  children: ReactNode
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      width={440}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Înapoi
          </Button>
          <Button variant="primary" onClick={onLater} disabled={busy} autoFocus>
            Continuă
          </Button>
        </>
      }
    >
      <div className="o-bcr">{children}</div>
    </Dialog>
  )
}

export function FleetBankStep({ state, busy, save, refresh }: Props) {
  const [hasAccount, setHasAccount] = useState<boolean | null>(
    state.bankConnected ? true : null,
  )
  const [connection, setConnection] = useState<BankConnectionDto | null>(null)
  const [requested, setRequested] = useState(
    () => state.progress.bcrRequested || readBcrDiscountIntent(),
  )
  const [error, setError] = useState('')
  const [offerOpen, setOfferOpen] = useState(false)
  // Pas deja terminat: cine s-a întors aici vrea să schimbe ceva, deci nu-l trimitem singuri mai departe.
  const revisit = state.progress.completedStep >= 4

  /**
   * Starea conexiunii, citită de la server. E și momentul finalizării: furnizorul nu ne sună
   * înapoi, deci abia întrebarea asta află că omul a autorizat la bancă.
   */
  const loadConnection = useCallback(async () => {
    const data = await bankService.getConnection()
    setConnection(data)
    await refresh()
    return data
  }, [refresh])

  // Prima citire, la intrarea în pas. Scrisă ca lanț de promisiuni, nu ca `await`: starea se
  // atinge doar din callback, iar un pas părăsit între timp nu mai scrie în componenta demontată.
  useEffect(() => {
    let cancelled = false

    bankService
      .getConnection()
      .then((data) => {
        if (!cancelled) setConnection(data)
      })
      .catch(() => {
        // O citire eșuată nu e o eroare de arătat aici: panoul de dedesubt oferă oricum conectarea.
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="o-stack" style={{ gap: 20 }}>
      <p className="o-q">Ai deja un cont bancar pentru această firmă?</p>
      <div className="o-yesno">
        {[true, false].map((value) => (
          <Button
            key={String(value)}
            variant={hasAccount === value ? 'primary' : 'secondary'}
            onClick={() => {
              setHasAccount(value)
              setOfferOpen(!value)
            }}
          >
            {value ? 'Da' : 'Nu'}
          </Button>
        ))}
      </div>
      {hasAccount && (
        <>
          {state.bankConnected ? (
            <Note tone="pos">
              Cont bancar conectat {connection?.institutionName} {connection?.accounts[0]?.iban}
            </Note>
          ) : (
            // Același panou ca în dashboard: alegi banca, îi dai datele pe care le cere ea și te
            // întorci. Înainte, pasul ăsta conecta „orb" — fără alegere de bancă — și cerea apoi
            // apăsarea manuală a unui buton de verificare.
            <BankConnectPanel connection={connection} onRefresh={loadConnection} onNotify={setError} hideHeader />
          )}
        </>
      )}
      <NoAccountDialog
        open={offerOpen}
        title="Deschide un cont BCR prin RIDElance"
        busy={busy}
        onClose={() => setOfferOpen(false)}
        onLater={() => void save({ step: 4, deferred: true, bcrRequested: requested })}
      >
        <img src="/logobcr.jpeg" alt="BCR" className="o-bcr__logo" />
        <p className="o-q">50 lei reducere/lună timp de 6 luni la abonamentul RIDElance.</p>
        <a href={BCR_ONBOARDING_URL} target="_blank" rel="noopener noreferrer" onClick={() => setRequested(true)} className="p-btn p-btn--secondary">
          Deschide cont BCR
        </a>
        <img src="/codqrbcr.jpeg" alt="Cod QR pentru deschiderea contului BCR" className="o-bcr__qr" />
      </NoAccountDialog>
      {error && <Note tone="neg">{error}</Note>}
      {/* Contul tocmai conectat: pasul trece singur mai departe. Revenit aici, „Continuă”. */}
      {hasAccount && state.bankConnected && (
        <AutoContinue
          manual={revisit}
          ready
          busy={busy}
          disabled={offerOpen}
          restartKey="bank-connected"
          onContinue={() => void save({ step: 4, bcrRequested: requested })}
        />
      )}
      <div>
        <Button variant="ghost" disabled={busy} onClick={() => void save({ step: 4, deferred: true, bcrRequested: requested })}>
          Voi configura contul bancar mai târziu
        </Button>
      </div>
    </div>
  )
}
