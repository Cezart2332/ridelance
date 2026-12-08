import { LuCheck, LuCopy } from 'react-icons/lu'
import { useEffect, useState, type ReactNode } from 'react'

import type { ArrFleetState } from '../../../services/onboarding.service'
import { stripeService } from '../../../services/stripe.service'
import { bankService, type BankConnectionDto, type BankTransactionDto } from '../../../services/bank.service'
import { getErrorMessage } from '../../../utils/errorHandler'
import { BankAccountCta } from '../../common/BankAccountCta'
import { BankConnectPanel } from '../../banking/BankConnectPanel'
import { InsuranceLinksGrid } from '../../insurance/InsuranceLinksGrid'
import { CompanyFormationSummary } from '../companyFormation/CompanyFormationSummary'
import { PfaPendingCard } from '../pfa/PfaPendingCard'
import type { MicroStepContext, MicroStepSlot } from '../microStepTypes'
import { IconButton, Note } from '../../dashboard/pfa-ui'
import { useOnboarding } from '../useOnboarding'

/**
 * Blocurile bogate pe care le poate cere un micro-pas, într-un singur loc.
 *
 * De ce un registru și nu JSX în config: fișierele din `config/` sunt date — se citesc ca o
 * listă de ecrane, nu ca o componentă. Iar faptul că fiecare bloc are exact o implementare e
 * chiar fix-ul cerut: „conturi ARR" și „generare dosar" apar pe patru ramuri, iar înainte
 * fiecare avea propria copie, deci fix-urile prindeau doar una.
 */
export function MicroStepSlotContent({
  slot,
  context,
}: {
  slot: MicroStepSlot
  context: MicroStepContext
}): ReactNode {
  switch (slot) {
    case 'bankAccountCta':
      return <BankAccountCta />
    case 'bankConnect':
      return <BankConnectSlot context={context} />
    case 'arrFleetPayment':
      return <ArrFleetPaymentSlot context={context} />
    case 'arrFleetStatus':
      return <ArrFleetStatusSlot context={context} />
    case 'onboardingAdvance':
      return <OnboardingAdvanceSlot />
    case 'pfaPending':
      return <PfaPendingSlot />
    case 'insuranceOffer':
      return (
        <InsuranceOffer
          note="RCA-ul, asigurarea de călători și bagaje și CASCO le poți face pe asigurari.ro."
          slugs={['rca', 'accidents_traveler', 'casco']}
        />
      )
  }
}

/**
 * Plata avansului, ca ecran de onboarding.
 *
 * Înainte, ecranul înlocuia tot runnerul din pagina pasului PFA, deci putea sta doar DUPĂ
 * întrebarea „ai deja PFA?" — adică plata venea după alegere. Ca slot, e un micro-pas ca oricare
 * altul și poate sta primul, între eligibilitate și PFA: cerem banii înainte, indiferent de ce
 * urmează să aleagă.
 */
/**
 * Conectarea băncii, în interiorul unui micro-pas.
 *
 * Conexiunea o citește `MICRO_RESOURCES.fiscal`, ca și restul stării pasului, deci `refresh()`-ul
 * global e și cel care aduce vestea că omul s-a întors de la bancă. Panoul își face oricum
 * pollingul lui cât timp așteaptă — de aici primește doar cum se reîmprospătează contextul.
 */
function BankConnectSlot({ context }: { context: MicroStepContext }) {
  const { refresh } = useOnboarding()
  const connection = (context.resources.bank as BankConnectionDto | null | undefined) ?? null

  // Conectat: banca, contul și mișcările. Panoul de conectare nu mai are ce face aici — pentru
  // o conexiune legată arăta din nou lista de bănci, de parcă nu s-ar fi întâmplat nimic.
  if (connection?.status === 'Linked') {
    return (
      <>
        <BankConnectedCard connection={connection} />
        <BankFirstTransactions />
      </>
    )
  }

  return <BankConnectPanel connection={connection} onRefresh={refresh} hideHeader />
}

const formatMoney = (value: number) =>
  new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'RON', maximumFractionDigits: 2 }).format(value)

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('ro-RO', { day: '2-digit', month: 'long', year: 'numeric' }) : '—'

/** Banca la care e conectat omul, cu contul citit de la ea. */
function BankConnectedCard({ connection }: { connection: BankConnectionDto }) {
  const rows: { label: string; value: string }[] = [
    ...connection.accounts.flatMap((account, index) => {
      const suffix = connection.accounts.length > 1 ? ` ${index + 1}` : ''
      return [
        { label: `IBAN${suffix}`, value: account.iban ?? '—' },
        { label: `Titular${suffix}`, value: account.ownerName ?? '—' },
        { label: `Monedă${suffix}`, value: account.currency ?? '—' },
      ]
    }),
    { label: 'Conectat la', value: formatDate(connection.linkedAtUtc) },
    { label: 'Ultima sincronizare', value: formatDate(connection.lastSyncedAtUtc) },
    { label: 'Acordul expiră la', value: formatDate(connection.consentExpiresAtUtc) },
  ]

  return (
    <div className="o-box">
      <div className="o-box__head">
        {connection.institutionLogo ? (
          <img src={connection.institutionLogo} alt="" className="o-box__logo" />
        ) : (
          <span className="o-box__logo">{connection.institutionName.slice(0, 2).toUpperCase()}</span>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="o-box__name">{connection.institutionName}</p>
          <p className="o-box__ok">Cont conectat prin open banking</p>
        </div>
      </div>

      {rows.map((row) => (
        <div key={row.label} className="o-kv">
          <span>{row.label}</span>
          <strong>{row.value}</strong>
        </div>
      ))}
    </div>
  )
}

/**
 * Primele tranzacții citite de la bancă, imediat după autorizare.
 *
 * E dovada, nu decorul: „conectat" e un cuvânt, iar omul tocmai a fost pe pagina băncii și s-a
 * întors fără să vadă nimic schimbat. Câteva mișcări din contul lui, cu sume și date reale, spun
 * fără dubiu că legătura chiar funcționează — și, de când extrasul de cont a ieșit din flux, exact
 * astea sunt datele pe care le va vedea contabilul.
 *
 * Lista goală nu e o eroare: prima sincronizare durează câteva momente, iar un cont nou chiar
 * poate să n-aibă nimic.
 */
function BankFirstTransactions() {
  const [transactions, setTransactions] = useState<BankTransactionDto[] | null>(null)
  const [totals, setTotals] = useState<{ in: number; out: number; count: number } | null>(null)

  useEffect(() => {
    let cancelled = false

    bankService
      .getTransactions({ page: 1, pageSize: 5 })
      .then((page) => {
        if (cancelled) return
        setTransactions(page.items)
        setTotals({ in: page.totalIn, out: page.totalOut, count: page.totalCount })
      })
      .catch(() => {
        if (!cancelled) setTransactions([])
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (transactions === null) {
    return null
  }

  return (
    <div className="o-box">
      <p className="o-box__cap">{transactions.length > 0 ? 'Ultimele mișcări citite din cont' : 'Cont conectat'}</p>

      {totals && totals.count > 0 && (
        <div className="o-totals">
          <span>
            {totals.count} {totals.count === 1 ? 'tranzacție citită' : 'tranzacții citite'}
          </span>
          <span>
            Intrări <b className="is-pos">{formatMoney(totals.in)}</b>
          </span>
          <span>
            Ieșiri <b>{formatMoney(Math.abs(totals.out))}</b>
          </span>
        </div>
      )}

      {transactions.length === 0 ? (
        <p className="o-box__empty">Încă nu s-a citit nicio tranzacție. Prima sincronizare durează câteva momente.</p>
      ) : (
        transactions.map((transaction) => (
          <div key={transaction.id} className="o-tx">
            <span className="o-tx__date">
              {transaction.bookingDate ? new Date(transaction.bookingDate).toLocaleDateString('ro-RO', { day: '2-digit', month: '2-digit' }) : '—'}
            </span>
            <span className="o-tx__who">{transaction.counterpartyName || transaction.remittanceInfo || 'Tranzacție'}</span>
            <span className={`o-tx__amt${transaction.amount >= 0 ? ' is-pos' : ''}`}>
              {transaction.amount >= 0 ? '+' : ''}
              {new Intl.NumberFormat('ro-RO', { style: 'currency', currency: transaction.currency || 'RON', maximumFractionDigits: 2 }).format(transaction.amount)}
            </span>
          </div>
        ))
      )}
    </div>
  )
}

/**
 * Dosarul PFA e la noi, ca ecran al pasului — nu ca pagină care înlocuiește pasul.
 *
 * Cât timp înlocuia pagina, apărea de îndată ce dosarul exista, adică imediat după numărul de
 * telefon: certificatele și rezumatul rămâneau în listă, dar nu se mai putea ajunge la ele. Ca
 * micro-pas, stă unde îi e locul — după rezumat — și lasă rail-ul să ducă înapoi la certificate
 * cât timp validarea nu s-a încheiat.
 *
 * Fără `onContinue`: butonul „mai departe" e al runnerului, ca la orice alt ecran.
 */
function PfaPendingSlot() {
  const { state, documents, refresh } = useOnboarding()

  return (
    <PfaPendingCard
      documents={documents}
      pfaRegistrationId={state?.pfaRegistrationId}
      onRefresh={refresh}
    />
  )
}

function OnboardingAdvanceSlot() {
  const { state } = useOnboarding()
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!state) return null

  const startPayment = async () => {
    setError(null)
    setPaying(true)
    try {
      const origin = window.location.origin
      // Eticheta de preț se formatează din starea serverului, nu se scrie în cod.
      await stripeService.redirectToInfiintarePfa(
        `${origin}/onboarding?pfa_setup_paid=1&session_id={{CHECKOUT_SESSION_ID}}`,
        `${origin}/onboarding/pfa`,
        `${(state.onboardingAdvanceBani / 100).toLocaleString('ro-RO')} lei`,
      )
    } catch (err) {
      // 422 = plata nu poate fi deschisă acum. Mesajul serverului spune exact de ce.
      setError(getErrorMessage(err, 'Nu am putut deschide plata. Încearcă din nou.'))
      setPaying(false)
    }
  }

  return (
    <div className="o-stack" style={{ gap: 16 }}>
      {error && <Note tone="neg">{error}</Note>}
      <CompanyFormationSummary state={state} onPay={() => void startPayment()} paying={paying} />
    </div>
  )
}

/**
 * Oferta partenerului, deasupra uploadului.
 *
 * Ecranele astea cereau o poliță pe care șoferul o are „de undeva", fără să spună de unde — deși
 * avem un partener și tarife negociate, ascunse într-un tab din Dashboard la care se ajunge abia
 * după înrolare. Linkurile vin din catalogul unic (`InsuranceLinksGrid`), ca URL-ul de afiliere
 * să nu ajungă scris în două locuri.
 */
function InsuranceOffer({ note, slugs }: { note: string; slugs: readonly string[] }) {
  return (
    <div>
      <p className="o-small" style={{ marginBottom: 12 }}>
        {note}
      </p>
      <InsuranceLinksGrid compact only={slugs} />
    </div>
  )
}

const arrFleetOf = (c: MicroStepContext) => (c.resources.arrFleet as ArrFleetState | undefined) ?? null

const lei = (bani: number) => `${(bani / 100).toLocaleString('ro-RO')} lei`

/** IBAN-ul se citește în grupuri de patru; se copiază fără spații, cum îl vrea banca. */
const groupIban = (iban: string) => iban.replace(/(.{4})/g, '$1 ').trim()

function CopyableRow({ label, value, copyValue }: { label: string; value: string; copyValue?: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(copyValue ?? value)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="o-copy">
      <div style={{ minWidth: 0 }}>
        <p className="o-copy__label">{label}</p>
        <p className="o-copy__value">{value}</p>
      </div>
      <IconButton
        size="sm"
        icon={copied ? LuCheck : LuCopy}
        label={copied ? 'Copiat' : `Copiază ${label.toLowerCase()}`}
        className={copied ? 'is-copied' : undefined}
        onClick={() => void copy()}
      />
    </div>
  )
}

/**
 * Plata către ARR: o singură sumă (408 lei pentru o platformă, 416 pentru ambele), ce acoperă și
 * contul de trezorerie al agenției din județul sediului social.
 */
function ArrFleetPaymentSlot({ context }: { context: MicroStepContext }) {
  const state = arrFleetOf(context)
  if (!state || state.paymentAmountBani === 0) return null

  const agency = state.agency

  return (
    <div className="o-stack" style={{ gap: 12 }}>
      <div className="o-due">
        <p className="o-due__cap">DE PLATĂ</p>
        <p className="o-due__value">{lei(state.paymentAmountBani)}</p>
        <p className="o-due__why">{state.paymentExplanation}</p>
      </div>

      {agency ? (
        <div className="o-box">
          <CopyableRow label="Beneficiar" value={agency.beneficiaryName} />
          <CopyableRow label="CIF" value={agency.fiscalCode} />
          <CopyableRow label="IBAN" value={groupIban(agency.iban)} copyValue={agency.iban} />
          <CopyableRow label="Trezoreria" value={agency.treasury} />
        </div>
      ) : (
        <Note tone="neg">{state.agencyError ?? 'Nu știm agenția ARR la care plătești. Scrie-ne la suport.'}</Note>
      )}

      {state.paymentProofOutdated && (
        <Note tone="warn">
          Ai schimbat platformele după ce ai încărcat dovada. Suma e acum {lei(state.paymentAmountBani)}: încarcă dovada pentru suma
          nouă.
        </Note>
      )}
    </div>
  )
}

/** Statusul procedurii după trimitere, cum îl setează agentul RIDElance. */
function ArrFleetStatusSlot({ context }: { context: MicroStepContext }) {
  const state = arrFleetOf(context)
  // Înainte de trimitere pasul n-are încă un status de procedură.
  if (!state?.submittedAtUtc) return null

  return (
    <div className="o-statusbox">
      <p className="o-due__cap">STATUS</p>
      <p className="o-statusbox__value">{state.statusLabel}</p>
    </div>
  )
}
