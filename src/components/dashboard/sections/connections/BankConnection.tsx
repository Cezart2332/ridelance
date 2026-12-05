import { useCallback, useEffect, useState } from 'react'
import { LuArrowLeft, LuArrowRight, LuLandmark, LuUnlink } from 'react-icons/lu'

import { PFA_PATHS } from '../../../../config/pfaNavigation'
import { bankService, type BankConnectionDto, type BankInstitutionDto } from '../../../../services/bank.service'
import { BANK_TERMS_URL, useBankConnect } from '../../../banking/useBankConnect'
import { Button, Card, Check, Dialog, Field, Input, Loading, Note, Search, Select, Spinner, Status, useToast } from '../../pfa-ui'

const dateLabel = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')

/**
 * Banca prin open banking (PSD2): starea conexiunii sau alegerea băncii. Mișcările din cont se
 * văd în „Încasări și plăți”, nu aici, ca să nu fie aceeași listă în două locuri.
 */
export function BankConnection() {
  const toast = useToast()
  const [loading, setLoading] = useState(true)
  const [connection, setConnection] = useState<BankConnectionDto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)

  const refresh = useCallback(async () => {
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

  // Providerul nu ne întoarce nimic după conectare; întrebarea e cea care revendică pe server.
  useEffect(() => {
    let cancelled = false
    bankService
      .getConnection()
      .then((data) => !cancelled && (setConnection(data), setError(null)))
      .catch(() => !cancelled && setError('Nu s-a putut încărca starea conexiunii bancare.'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [])

  const disconnect = async () => {
    setConfirm(false)
    try {
      await bankService.disconnect()
      toast('Banca a fost deconectată.', 'success')
      await refresh()
    } catch {
      toast('Deconectarea nu a reușit.', 'error')
    }
  }

  if (loading) return <Loading />

  const linked = connection?.status === 'Linked'

  return (
    <>
      {error && <Note tone="neg">{error}</Note>}
      {connection && (connection.status === 'Expired' || connection.status === 'Error') && (
        <Note tone="warn" title={connection.status === 'Expired' ? `Acordul ${connection.institutionName} a expirat` : 'Sincronizarea s-a oprit'}>
          {connection.status === 'Expired' ? 'Băncile cer reautorizare la câteva luni. Alege banca din nou.' : connection.errorMessage ?? 'Reconectează contul.'}
        </Note>
      )}

      {linked && connection ? (
        <Card
          title={
            <span className="p-row" style={{ gap: 10 }}>
              <BankLogo src={connection.institutionLogo} />
              {connection.institutionName}
            </span>
          }
          aside={<Status tone="pos">Conectat</Status>}
          footer={
            <>
              <Button size="sm" variant="ghost" icon={LuUnlink} onClick={() => setConfirm(true)}>
                Deconectează
              </Button>
              <span className="p-spacer" />
              <Button size="sm" iconRight={LuArrowRight} to={PFA_PATHS.transactions}>
                Încasări și plăți
              </Button>
            </>
          }
        >
          <dl className="p-kv">
            <dt>Conturi</dt>
            <dd className="p-mono">{connection.accounts.map((a) => a.iban ?? 'Cont bancar').join(', ') || 'Cont bancar'}</dd>
            <dt>Acord valabil până la</dt>
            <dd>{dateLabel(connection.consentExpiresAtUtc)}</dd>
            <dt>Ultima sincronizare</dt>
            <dd>{connection.lastSyncedAtUtc ? new Date(connection.lastSyncedAtUtc).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' }) : 'În curs'}</dd>
          </dl>
        </Card>
      ) : (
        <BankPicker connection={connection} onRefresh={refresh} onNotify={(message) => toast(message, 'error')} />
      )}

      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        width={420}
        title="Deconectezi banca?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Anulează
            </Button>
            <Button variant="danger" onClick={() => void disconnect()}>
              Deconectează
            </Button>
          </>
        }
      >
        <p className="p-small p-muted" style={{ margin: 0 }}>
          Sincronizarea se oprește și contabilul nu mai vede mișcările noi. Tranzacțiile vechi rămân.
        </p>
      </Dialog>
    </>
  )
}

function BankPicker({ connection, onRefresh, onNotify }: { connection: BankConnectionDto | null; onRefresh: () => Promise<BankConnectionDto | null>; onNotify: (message: string) => void }) {
  const bank = useBankConnect({ connection, onRefresh, onNotify })
  const { selected, extra, setExtra } = bank

  if (bank.waiting && !bank.linkExpired && !bank.restarted) {
    return (
      <Card>
        <div className="p-row" style={{ gap: 14, flexWrap: 'wrap' }}>
          <Spinner />
          <div style={{ flex: 1, minWidth: 200 }}>
            <div className="p-strong">{bank.pendingLink ? 'Deschide pagina băncii' : 'Se așteaptă confirmarea de la bancă'}</div>
            <div className="p-small p-muted">{bank.pendingLink ? 'Browserul a blocat fila băncii.' : 'Termină autorizarea în fila deschisă. Pagina se actualizează singură.'}</div>
          </div>
          {bank.pendingLink && (
            <Button variant="primary" href={bank.pendingLink}>
              Mergi la bancă
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              bank.setPendingLink(null)
              bank.setRestarted(true)
            }}
          >
            Începe din nou
          </Button>
        </div>
      </Card>
    )
  }

  const terms = (
    <Check checked={bank.termsAccepted} onChange={bank.setTermsAccepted}>
      Accept{' '}
      <a href={BANK_TERMS_URL} target="_blank" rel="noopener noreferrer">
        termenii serviciului de open banking
      </a>
    </Check>
  )

  if (selected) {
    return (
      <Card
        title={selected.name}
        aside={
          <Button size="sm" variant="ghost" icon={LuArrowLeft} onClick={() => bank.setSelected(null)}>
            Înapoi
          </Button>
        }
      >
        <div className="p-stack" style={{ maxWidth: 520 }}>
          {selected.requiresPsuId && (
            <Field label="Utilizatorul tău la bancă" htmlFor="bank-psu-id">
              <Input id="bank-psu-id" value={extra.psuId} onChange={(e) => setExtra((v) => ({ ...v, psuId: e.target.value }))} />
            </Field>
          )}
          {selected.requiresPsuIdType && (
            <Field label="Tipul contului" htmlFor="bank-psu-type">
              <Select id="bank-psu-type" value={extra.psuIdType} onChange={(e) => setExtra((v) => ({ ...v, psuIdType: e.target.value }))}>
                <option value="">Alege</option>
                <option value="PF">Persoană fizică</option>
                <option value="PJ">Firmă</option>
              </Select>
            </Field>
          )}
          {extra.psuIdType === 'PJ' && (
            <Field label="Cod client firmă (opțional)" htmlFor="bank-corp-id">
              <Input id="bank-corp-id" value={extra.psuCorporateId} onChange={(e) => setExtra((v) => ({ ...v, psuCorporateId: e.target.value }))} />
            </Field>
          )}
          {selected.requiresIban && (
            <Field label="IBAN" htmlFor="bank-iban">
              <Input id="bank-iban" className="p-mono" value={extra.iban} onChange={(e) => setExtra((v) => ({ ...v, iban: e.target.value }))} />
            </Field>
          )}
          {terms}
          {bank.error && <Note tone="neg">{bank.error}</Note>}
          <div>
            <Button variant="primary" loading={bank.connecting} disabled={bank.missingField || !bank.termsAccepted} onClick={() => void bank.connect(selected, extra)}>
              Mergi la bancă
            </Button>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <Card title="Alege banca" aside={bank.institutions && <Search value={bank.search} onChange={bank.setSearch} placeholder="Caută banca" style={{ width: 'min(240px, 44vw)' }} />}>
      <div className="p-stack">
        {bank.linkExpired && !bank.restarted && <Note tone="warn">Autorizarea anterioară nu s-a terminat la timp. Alege banca din nou.</Note>}
        {bank.institutionsError ? (
          <Note tone="neutral">{bank.institutionsError}</Note>
        ) : bank.institutions === null ? (
          <Loading />
        ) : (
          <>
            {bank.error && <Note tone="neg">{bank.error}</Note>}
            <div className="p-banks">
              {bank.filtered.map((inst: BankInstitutionDto) => (
                <button key={inst.id} type="button" className="p-bank" disabled={bank.connecting} onClick={() => bank.pick(inst)}>
                  <BankLogo src={inst.logo} />
                  <span className="p-ellipsis">{inst.name}</span>
                </button>
              ))}
            </div>
            {terms}
          </>
        )}
      </div>
    </Card>
  )
}

function BankLogo({ src }: { src: string | null }) {
  const [broken, setBroken] = useState(false)
  if (src && !broken) return <img src={src} alt="" className="p-bank__logo" onError={() => setBroken(true)} />
  return (
    <span className="p-bank__logo p-item__icon">
      <LuLandmark aria-hidden />
    </span>
  )
}
