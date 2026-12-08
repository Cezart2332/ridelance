import { useState } from 'react'

import { LuArrowLeft, LuLandmark, LuRotateCcw } from 'react-icons/lu'

import { Button, Field, Input, Note, Search, Select, Spinner } from '../dashboard/pfa-ui'
import type { BankConnectionDto } from '../../services/bank.service'
import { BANK_TERMS_URL as TERMS_URL, useBankConnect } from './useBankConnect'

/**
 * Conectarea unui cont bancar prin open banking, într-un singur loc.
 *
 * Trăiește separat de ecranele care îl folosesc fiindcă sunt patru: fila „Banca" din ambele
 * dashboarduri, pasul de bancă din înrolarea SRL, ecranul de bancă din înrolarea PFA și pagina de
 * conexiuni a firmei. Înainte, fiecare avea propria variantă — cel din înrolarea SRL conecta
 * „orb", fără să te lase să alegi banca, iar cel din pagina de conexiuni nu conecta deloc.
 *
 * Ce nu se vede la prima citire: unele bănci cer date suplimentare *înainte* de consimțământ
 * (numele de utilizator de la bancă, PF sau PJ, codul de client firmă). Care anume ne spune tot
 * furnizorul, per bancă, deci ecranul de date suplimentare apare exact când trebuie și numai cu
 * câmpurile cerute.
 */
export interface BankConnectPanelProps {
  /** Conexiunea curentă, așa cum o știe părintele. Null înseamnă „încă niciuna". */
  connection: BankConnectionDto | null
  /** Reîncarcă starea din server. Panoul o cheamă la fiecare pas care poate schimba ceva. */
  onRefresh: () => Promise<BankConnectionDto | null> | Promise<void> | void
  /** Mesaje pentru bara de notificări a părintelui, dacă are una. */
  onNotify?: (message: string) => void
  /** Fără antet propriu — pentru ecranele care au deja titlul lor. */
  hideHeader?: boolean
}

export function BankConnectPanel({
  connection,
  onRefresh,
  onNotify,
  hideHeader = false,
}: BankConnectPanelProps) {
  const {
    institutions,
    institutionsError,
    search,
    setSearch,
    selected,
    setSelected,
    extra,
    setExtra,
    termsAccepted,
    setTermsAccepted,
    connecting,
    error,
    pendingLink,
    setPendingLink,
    restarted,
    setRestarted,
    waiting,
    linkExpired,
    connect,
    filtered,
    missingField,
    pick,
  } = useBankConnect({ connection, onRefresh, onNotify })

  // ── În așteptarea autorizării ─────────────────────────────────────────────
  if (waiting && !linkExpired && !restarted) {
    return (
      <div className="p-bank">
        <div className="p-bank__wait">
          <Spinner size="lg" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong className="p-bank__title">{pendingLink ? 'Deschide pagina băncii' : 'Se așteaptă confirmarea de la bancă'}</strong>
            <p className="p-bank__text">
              {pendingLink
                ? 'Browserul a blocat deschiderea automată a filei. Apasă butonul ca să continui conectarea.'
                : 'Termină autorizarea în fila care s-a deschis. Pagina se actualizează singură când banca răspunde — nu e nevoie să faci nimic aici.'}
            </p>
          </div>
          <div className="p-bank__row">
            {pendingLink && (
              <a className="p-btn p-btn--primary" href={pendingLink} target="_blank" rel="noopener">
                Mergi la bancă
              </a>
            )}
            <Button
              variant="ghost"
              onClick={() => {
                setPendingLink(null)
                setRestarted(true)
              }}
            >
              Începe din nou
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // ── Datele pe care le cere banca aleasă ───────────────────────────────────
  if (selected) {
    return (
      <div className="p-bank">
        <div className="p-bank__row">
          <Button variant="ghost" icon={LuArrowLeft} onClick={() => setSelected(null)}>
            Înapoi
          </Button>
          <strong className="p-bank__title p-bank__title--lg">{selected.name}</strong>
        </div>

        <p className="p-bank__text">
          Banca asta cere câteva date înainte de a-ți afișa ecranul de autorizare. Le trimitem
          direct ei; nu le păstrăm.
        </p>

        {selected.requiresPsuId && (
          <Field label="Utilizatorul tău la bancă" htmlFor="bank-psu-id" hint="Numele de utilizator cu care intri în aplicația băncii.">
            <Input id="bank-psu-id" className="p-bank__field" value={extra.psuId} onChange={(e) => setExtra((v) => ({ ...v, psuId: e.target.value }))} />
          </Field>
        )}

        {selected.requiresPsuIdType && (
          <Field label="Tipul contului">
            <Select
              className="p-bank__field"
              aria-label="Tipul contului"
              value={extra.psuIdType}
              onValueChange={(value) => setExtra((v) => ({ ...v, psuIdType: value }))}
              options={[
                { value: 'PF', label: 'Persoană fizică' },
                { value: 'PJ', label: 'Firmă' },
              ]}
            />
          </Field>
        )}

        {extra.psuIdType === 'PJ' && (
          <Field label="Cod client firmă (opțional)" htmlFor="bank-corp-id" hint="Cerut doar de unele bănci pentru conturile de firmă.">
            <Input id="bank-corp-id" className="p-bank__field" value={extra.psuCorporateId} onChange={(e) => setExtra((v) => ({ ...v, psuCorporateId: e.target.value }))} />
          </Field>
        )}

        {selected.requiresIban && (
          <Field label="IBAN-ul contului" htmlFor="bank-iban" hint="Banca cere dinainte contul pentru care dai acordul.">
            <Input id="bank-iban" className="p-bank__field" value={extra.iban} onChange={(e) => setExtra((v) => ({ ...v, iban: e.target.value }))} />
          </Field>
        )}

        <TermsCheckbox checked={termsAccepted} onChange={setTermsAccepted} />

        {error && <Note tone="neg">{error}</Note>}

        <div>
          <Button variant="primary" disabled={missingField || !termsAccepted} loading={connecting} onClick={() => void connect(selected, extra)}>
            {connecting ? 'Se deschide banca…' : 'Mergi la bancă'}
          </Button>
        </div>
      </div>
    )
  }

  // ── Selectorul de bănci ───────────────────────────────────────────────────
  return (
    <div className="p-bank">
      {!hideHeader && (
        <div className="p-bank__head">
          <span className="p-bank__badge">
            <LuLandmark aria-hidden />
          </span>
          <div>
            <strong className="p-bank__title p-bank__title--lg">Alege banca ta</strong>
            <p className="p-bank__text">
              Vei fi redirecționat pe pagina securizată a băncii pentru autorizare. RIDElance nu
              vede și nu stochează parola ta de bancă.
            </p>
          </div>
        </div>
      )}

      {linkExpired && !restarted && (
        <Note tone="warn" icon={LuRotateCcw}>
          Autorizarea anterioară nu s-a finalizat la timp. Alege banca și reia conectarea.
        </Note>
      )}

      {institutionsError ? (
        <Note tone="accent">{institutionsError}</Note>
      ) : institutions === null ? (
        <div className="p-bank__loading">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          <Search value={search} onChange={setSearch} placeholder="Caută banca…" style={{ maxWidth: 360 }} />

          {error && <Note tone="neg">{error}</Note>}

          <div className="p-bank__grid">
            {filtered.map((inst) => (
              <button key={inst.id} type="button" className="p-bank__inst" disabled={connecting} onClick={() => pick(inst)}>
                <BankLogo src={inst.logo} />
                <span>{inst.name}</span>
              </button>
            ))}
          </div>

          <TermsCheckbox checked={termsAccepted} onChange={setTermsAccepted} />
        </>
      )}
    </div>
  )
}

/**
 * Logo-ul unei bănci, cu iconița generică în loc când lipsește sau nu se poate desena — altfel o
 * imagine stricată lasă un pătrat gol în listă.
 */
function BankLogo({ src }: { src: string | null }) {
  const [broken, setBroken] = useState(false)

  if (src && !broken) {
    return <img className="p-bank__logo" src={src} alt="" onError={() => setBroken(true)} />
  }

  return (
    <span className="p-bank__logo p-bank__logo--empty">
      <LuLandmark aria-hidden />
    </span>
  )
}

/**
 * Acordul cu termenii serviciului de open banking.
 *
 * Nu e o formalitate de-a noastră: furnizorul respinge deschiderea consimțământului dacă nu îi
 * trimitem acordul, deci butonul de conectare chiar depinde de bifă.
 */
function TermsCheckbox({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="p-terms p-bank__terms">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Sunt de acord cu{' '}
        <a href={TERMS_URL} target="_blank" rel="noopener noreferrer">
          termenii serviciului de open banking
        </a>
        , furnizat de Smart Fintech, autorizat de BNR.
      </span>
    </label>
  )
}

export default BankConnectPanel
