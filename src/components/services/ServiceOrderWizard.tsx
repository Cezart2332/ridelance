import { LuCheck, LuUpload, LuX } from 'react-icons/lu'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import {
  companyFormationService,
  emptyAdresa,
  emptyPersoana,
  type ConsultoOffice,
  type IdentityCardScan,
  type LegalConsentFlow,
  type PersoanaFizica,
} from '../../services/companyFormation.service'
import { ONE_TIME_SERVICES, stripeService, type ServiceKey } from '../../services/stripe.service'
import { canonicalCounty } from '../../data/counties'
import { getErrorMessage } from '../../utils/errorHandler'
import { Button, Field, IconButton, Input, Modal, Note, Spinner, cx } from '../dashboard/pfa-ui'
import { PaymentPolicyAcceptance } from '../common/PaymentPolicyAcceptance'
import { TermsAcceptance } from '../common/TermsAcceptance'
import { PanelCard } from '../onboarding/PanelCard'
import { ConsentWizard } from '../onboarding/companyFormation/ConsentWizard'
import { OfficeZonePicker } from '../onboarding/companyFormation/OfficeZonePicker'
import { PersoanaFizicaForm } from '../onboarding/companyFormation/PersoanaFizicaForm'
import { RegisteredOfficeForm, type RegisteredOfficeValue } from '../onboarding/companyFormation/RegisteredOfficeForm'
import { missingOfficeFields } from '../onboarding/companyFormation/officeRules'
import { SignaturePad, type SignatureResult } from '../onboarding/companyFormation/SignaturePad'
import { isValidCnp } from '../onboarding/companyFormation/cnp'

/**
 * Comanda unui serviciu individual, cu formularul lui — aceleași ecrane ca ramura „Nu am PFA"
 * din onboarding, fără cont.
 *
 * Înființarea PFA și Start Ride: datele tale, sediul social, acordul semnat. Găzduirea sediului:
 * datele titularului și zona din lista Consulto. La final plata; după ea dosarul pleacă singur
 * la Consulto. Nimic nu se salvează înainte de plată — serverul primește formularul întreg și
 * îl refuză dacă lipsește ceva, înainte să deschidă plata.
 */

type StepId = 'contact' | 'persoana' | 'sediu' | 'acord' | 'plata'

const STEP_TITLES: Record<StepId, string> = {
  contact: 'Cum te contactăm',
  persoana: 'Datele tale',
  sediu: 'Sediul social',
  acord: 'Acord de consimțământ',
  plata: 'Plata',
}

const FORMATION_STEPS: StepId[] = ['contact', 'persoana', 'sediu', 'acord', 'plata']
const HOSTING_STEPS: StepId[] = ['contact', 'persoana', 'sediu', 'plata']

/** Ce primește omul, spus pe primul ecran. Aceleași promisiuni ca pe card, cu pașii de după. */
const SERVICE_INTRO: Record<ServiceKey, string[]> = {
  infiintare_pfa: [
    'Completezi aici datele personale, sediul social și acordul, exact ca în aplicație.',
    'După plată, dosarul pleacă automat la Consulto, partenerul nostru pentru înființare. De ONRC și ANAF se ocupă ei.',
  ],
  start_ride: [
    'Include deschiderea PFA-ului și înregistrarea în scopuri de TVA intracomunitar.',
    'Completezi aici datele personale, sediul social și acordul, exact ca în aplicație. După plată, dosarul pleacă automat la Consulto.',
    'Taxele ARR nu sunt incluse.',
  ],
  sediu_social: [
    'Găzduirea sediului social pentru PFA, printr-o adresă pusă la dispoziție de Consulto. Tarif anual.',
    'Alegi zona. Adresa exactă și contractul de găzduire vin de la Consulto după validarea datelor.',
  ],
}

const ALLOWED_DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024

interface IdentityDocument {
  fileName: string
  contentType: string
  data: string
}

export interface ServiceOrderContact {
  name: string
  email: string
  phone: string
}

interface ServiceOrderWizardProps {
  open: boolean
  serviceKey: ServiceKey | null
  onClose: () => void
  /** Din dashboard: datele de contact ale contului, ca omul să nu le mai scrie. */
  contact?: Partial<ServiceOrderContact>
  /** Unde se întoarce plata. Implicit pagina de servicii de pe site. */
  successUrl?: string
  cancelUrl?: string
}

const emptyOffice = (): RegisteredOfficeValue => ({
  office: {
    type: null,
    consultoOfficeId: null,
    isOwner: null,
    adresa: emptyAdresa(),
    acknowledgedOwnershipDocs: false,
    acknowledgedSubmitLater: false,
    acknowledgedOwnerConsent: null,
  },
  owners: [],
})

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Aceleași condiții ca pe server (`PersoanaFizica.IsComplete` + CNP valid). */
function personMissing(p: PersoanaFizica): string[] {
  const missing: string[] = []
  if (!p.nume?.trim()) missing.push('numele')
  if (!p.prenume?.trim()) missing.push('prenumele')
  if (!p.cnp || !isValidCnp(p.cnp)) missing.push('un CNP valid')
  if ((p.tipAct === 'CI' || p.tipAct === 'BI') && !p.serieAct?.trim()) missing.push('seria actului')
  if (!p.numarAct?.trim()) missing.push('numărul actului')
  if (!p.autoritateEmitenta?.trim()) missing.push('autoritatea emitentă')
  if (!p.dataEmiterii) missing.push('data emiterii')
  if (!p.dataExpirarii) missing.push('data expirării')
  const d = p.domiciliu
  if (!d.judet || !d.localitate || !d.strada || !d.numar) missing.push('domiciliul complet')
  if (!/^\d{6}$/.test(d.codPostal ?? '')) missing.push('codul poștal')
  return missing
}

/** Aceleași condiții ca `CompanyFormationRequest.RegisteredOfficeComplete`. */
function officeComplete({ office, owners }: RegisteredOfficeValue): boolean {
  if (office.type === 'ConsultoProvided') return office.consultoOfficeId !== null
  if (office.type !== 'Own') return false
  if (missingOfficeFields(office.adresa).length > 0) return false
  if (office.isOwner === null || !office.acknowledgedOwnershipDocs || !office.acknowledgedSubmitLater) return false
  if (office.isOwner) return true
  return office.acknowledgedOwnerConsent === true && owners.length > 0 && owners.every((o) => personMissing(o.persoana).length === 0)
}

/** Ce s-a citit din buletin trece peste formular; ce n-a putut fi citit rămâne cum era. */
function applyScan(p: PersoanaFizica, scan: IdentityCardScan): PersoanaFizica {
  const d = scan.domiciliu
  return {
    ...p,
    nume: scan.nume ?? p.nume,
    prenume: scan.prenume ?? p.prenume,
    cnp: scan.cnp ?? p.cnp,
    serieAct: scan.serieAct ?? p.serieAct,
    numarAct: scan.numarAct ?? p.numarAct,
    autoritateEmitenta: scan.autoritateEmitenta ?? p.autoritateEmitenta,
    dataEmiterii: scan.dataEmiterii ?? p.dataEmiterii,
    dataExpirarii: scan.dataExpirarii ?? p.dataExpirarii,
    domiciliu: {
      ...p.domiciliu,
      judet: canonicalCounty(d.judet) ?? p.domiciliu.judet,
      localitate: d.localitate ?? p.domiciliu.localitate,
      strada: d.strada ?? p.domiciliu.strada,
      numar: d.numar ?? p.domiciliu.numar,
      bloc: d.bloc ?? p.domiciliu.bloc,
      scara: d.scara ?? p.domiciliu.scara,
      etaj: d.etaj ?? p.domiciliu.etaj,
      apartament: d.apartament ?? p.domiciliu.apartament,
      codPostal: d.codPostal ?? p.domiciliu.codPostal,
    },
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function ServiceOrderWizard(props: ServiceOrderWizardProps) {
  return (
    <Modal open={props.open && props.serviceKey !== null} onClose={props.onClose} label="Comandă serviciu" width={900} className="p-order">
      {/* Cheia pe serviciu: alt serviciu = formular gol, nu datele rămase de la precedentul. */}
      {props.serviceKey && <WizardBody key={props.serviceKey} {...props} serviceKey={props.serviceKey} />}
    </Modal>
  )
}

function WizardBody({
  serviceKey,
  onClose,
  contact: initialContact,
  successUrl,
  cancelUrl,
}: ServiceOrderWizardProps & { serviceKey: ServiceKey }) {
  const service = ONE_TIME_SERVICES.find((s) => s.key === serviceKey)
  const hosting = serviceKey === 'sediu_social'
  const steps = hosting ? HOSTING_STEPS : FORMATION_STEPS

  const [stepIndex, setStepIndex] = useState(0)
  const [contact, setContact] = useState<ServiceOrderContact>({
    name: initialContact?.name ?? '',
    email: initialContact?.email ?? '',
    phone: initialContact?.phone ?? '',
  })
  const [solicitant, setSolicitant] = useState<PersoanaFizica>(emptyPersoana())
  const [identityDocument, setIdentityDocument] = useState<IdentityDocument | null>(null)
  const [documentError, setDocumentError] = useState<string | null>(null)
  // Buletinul citit de model: câmpurile completate, starea citirii și ce n-a mers.
  const [scanning, setScanning] = useState(false)
  const [scanNote, setScanNote] = useState<string | null>(null)
  const [prefilled, setPrefilled] = useState<Set<string>>(new Set())
  const [officeValue, setOfficeValue] = useState<RegisteredOfficeValue>(emptyOffice())
  const [company, setCompany] = useState({ name: '', cui: '' })
  const [consentDone, setConsentDone] = useState(false)
  const [signature, setSignature] = useState<SignatureResult | null>(null)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [policyAccepted, setPolicyAccepted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [offices, setOffices] = useState<ConsultoOffice[] | null>(null)
  const [flow, setFlow] = useState<LegalConsentFlow | null>(null)
  const [catalogError, setCatalogError] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      // Fără cont: un refuz de la server nu are voie să trimită vizitatorul la login.
      companyFormationService.getConsultoOffices({ publicRequest: true }),
      hosting ? Promise.resolve(null) : companyFormationService.getConsentFlow(undefined, { publicRequest: true }),
    ])
      .then(([list, consent]) => {
        if (cancelled) return
        setOffices(list)
        setFlow(consent)
      })
      .catch(() => {
        if (!cancelled) setCatalogError(true)
      })
    return () => {
      cancelled = true
    }
  }, [hosting])

  // Pasul nou începe de sus, nu de unde a rămas derularea celui vechi.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [stepIndex])

  const step = steps[stepIndex]

  const contactMissing = useMemo(() => {
    const missing: string[] = []
    if (!contact.name.trim()) missing.push('numele')
    if (!EMAIL.test(contact.email.trim())) missing.push('un email valid')
    if (contact.phone.replace(/\D/g, '').length < 10) missing.push('telefonul')
    return missing
  }, [contact])

  const persoanaMissing = useMemo(() => {
    const missing = personMissing(solicitant)
    if (!identityDocument) missing.push('buletinul')
    return missing
  }, [solicitant, identityDocument])

  const sediuReady = hosting ? officeValue.office.consultoOfficeId !== null : officeComplete(officeValue)

  const reasons: Record<StepId, string[]> = {
    contact: contactMissing,
    persoana: persoanaMissing,
    sediu: sediuReady ? [] : [hosting ? 'zona sediului' : 'datele sediului și bifele'],
    acord: consentDone && signature ? [] : [consentDone ? 'semnătura' : 'acceptarea declarațiilor'],
    plata: termsAccepted && policyAccepted ? [] : ['acceptarea termenilor și a politicii de plăți'],
  }

  const missing = reasons[step]
  const isLast = stepIndex === steps.length - 1

  const pickDocument = async (file: File | undefined) => {
    setDocumentError(null)
    if (!file) return
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      setDocumentError('Încarcă o poză (JPG, PNG, WebP) sau un PDF.')
      return
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      setDocumentError('Fișierul are peste 10 MB. Fă o poză mai mică sau un PDF comprimat.')
      return
    }
    setIdentityDocument({ fileName: file.name, contentType: file.type, data: await readAsDataUrl(file) })

    // Ca în onboarding: actul încărcat completează singur datele, omul doar le verifică.
    setScanning(true)
    setScanNote(null)
    try {
      const scan = await companyFormationService.scanIdentityCardPublic(file)
      setSolicitant((current) => applyScan(current, scan))
      setPrefilled(new Set(scan.prefilledFields))
      setScanNote(scan.note)
    } catch (err) {
      setScanNote(getErrorMessage(err, 'Nu am putut citi actul. Completează datele de mână.'))
    } finally {
      setScanning(false)
    }
  }

  const pay = async () => {
    setSubmitting(true)
    setError(null)
    const { office, owners } = officeValue
    try {
      await stripeService.redirectToPublicService(
        serviceKey,
        { customerName: contact.name.trim(), customerEmail: contact.email.trim(), customerPhone: contact.phone.trim() },
        {
          solicitant: { ...solicitant },
          office: hosting
            ? {
                type: 'ConsultoProvided',
                consultoOfficeId: office.consultoOfficeId,
                acknowledgedOwnershipDocs: false,
                acknowledgedSubmitLater: false,
                owners: [],
              }
            : {
                type: office.type,
                consultoOfficeId: office.consultoOfficeId,
                isOwner: office.isOwner,
                adresa: office.adresa,
                acknowledgedOwnershipDocs: office.acknowledgedOwnershipDocs,
                acknowledgedSubmitLater: office.acknowledgedSubmitLater,
                acknowledgedOwnerConsent: office.acknowledgedOwnerConsent,
                owners: owners.map((o) => ({ id: o.id, persoana: o.persoana })),
              },
          companyName: hosting ? company.name.trim() || null : null,
          companyCui: hosting ? company.cui.trim() || null : null,
          identityDocument: identityDocument!,
          signature:
            !hosting && signature
              ? {
                  signatureImage: signature.image,
                  signatureVector: JSON.stringify(signature.strokes),
                  canvasWidth: signature.canvasWidth,
                  canvasHeight: signature.canvasHeight,
                  consents: (flow?.steps ?? []).map((s) => ({ stepKey: s.key })),
                }
              : null,
        },
        { successUrl, cancelUrl },
      )
    } catch (err) {
      // Mesajul serverului spune exact ce lipsește (CNP invalid, act expirat, zonă indisponibilă).
      setError(getErrorMessage(err, 'Nu am putut deschide plata. Încearcă din nou.'))
      setSubmitting(false)
    }
  }

  const next = () => {
    if (missing.length > 0 || scanning) return
    if (isLast) {
      void pay()
      return
    }
    setStepIndex((i) => i + 1)
  }

  return (
    <>
      <div className="p-order__head">
        <div className="p-order__top">
          <div style={{ minWidth: 0 }}>
            <h1 className="p-order__title">{service?.title}</h1>
            <div className="p-order__price">{service?.price}</div>
          </div>
          <IconButton icon={LuX} label="Închide" onClick={onClose} disabled={submitting} />
        </div>

        <StepRail steps={steps} current={stepIndex} />
      </div>

      <div ref={scrollRef} className="p-order__body">
        <h2 className="p-order__h2">{STEP_TITLES[step]}</h2>

        {catalogError && <Note tone="warn">Nu am putut încărca lista de sedii sau textele acordului. Închide și încearcă din nou.</Note>}

        {step === 'contact' && (
          <>
            <PanelCard>
              <div className="p-order__intro">
                {SERVICE_INTRO[serviceKey].map((line) => (
                  <div key={line}>
                    <LuCheck aria-hidden />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </PanelCard>
            <PanelCard title="Datele de contact">
              <div className="p-order__stack">
                <Field label="Nume complet" htmlFor="order-name">
                  <Input id="order-name" value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} autoComplete="name" />
                </Field>
                <Field label="Email" htmlFor="order-email" hint="Aici primești confirmarea plății și factura.">
                  <Input id="order-email" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} autoComplete="email" />
                </Field>
                <Field label="Telefon" htmlFor="order-phone">
                  <Input id="order-phone" type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} autoComplete="tel" />
                </Field>
              </div>
            </PanelCard>
          </>
        )}

        {step === 'persoana' && (
          <>
            <PanelCard title="Buletinul">
              <div className="p-order__stack" style={{ gap: 12 }}>
                <p className="p-order__muted">
                  Încarcă o poză clară sau un PDF cu buletinul. Citim datele și le completăm noi mai jos — tu doar le
                  verifici. Actul merge la Consulto împreună cu dosarul.
                </p>
                <label className={cx('p-btn p-btn--secondary p-order__upload', identityDocument && 'is-done')}>
                  {identityDocument ? <LuCheck aria-hidden /> : <LuUpload aria-hidden />}
                  <span className="p-ellipsis">{identityDocument ? identityDocument.fileName : 'Încarcă buletinul'}</span>
                  <input type="file" accept={ALLOWED_DOCUMENT_TYPES.join(',')} onChange={(e) => void pickDocument(e.target.files?.[0])} />
                </label>
                {documentError && <p className="p-order__error">{documentError}</p>}
                {scanning && (
                  <div className="p-order__scan" role="status">
                    <Spinner size="sm" />
                    Citim datele din buletin…
                  </div>
                )}
                {!scanning && scanNote && <Note tone="accent">{scanNote}</Note>}
              </div>
            </PanelCard>

            <PanelCard>
              <PersoanaFizicaForm value={solicitant} onChange={setSolicitant} onBlur={() => {}} prefilled={prefilled} disabled={scanning} />
            </PanelCard>

            {hosting && (
              <PanelCard title="Ai deja PFA?">
                <div className="p-order__stack">
                  <p className="p-order__muted">
                    Dacă PFA-ul există deja, scrie-ne denumirea și CUI-ul. Dacă e în curs de înființare, lasă câmpurile goale.
                  </p>
                  <Field label="Denumirea PFA (opțional)" htmlFor="order-company">
                    <Input id="order-company" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} />
                  </Field>
                  <Field label="CUI (opțional)" htmlFor="order-cui">
                    <Input id="order-cui" value={company.cui} onChange={(e) => setCompany({ ...company, cui: e.target.value })} />
                  </Field>
                </div>
              </PanelCard>
            )}
          </>
        )}

        {step === 'sediu' &&
          (hosting ? (
            offices && offices.length > 0 ? (
              <PanelCard title="În ce zonă vrei sediul social?">
                <div className="p-order__stack">
                  <p className="p-order__muted">
                    Alege zona care ți se potrivește. Adresa exactă și contractul de găzduire vin de la
                    Consulto după validarea dosarului.
                  </p>
                  <OfficeZonePicker
                    offices={offices}
                    value={officeValue.office.consultoOfficeId}
                    onChange={(consultoOfficeId) =>
                      setOfficeValue({ ...officeValue, office: { ...officeValue.office, type: 'ConsultoProvided', consultoOfficeId } })
                    }
                  />
                </div>
              </PanelCard>
            ) : (
              <Note tone="accent">
                {offices === null ? 'Se încarcă zonele disponibile…' : 'Momentan nu există zone disponibile. Revino mai târziu sau scrie-ne la contact@ridelance.ro.'}
              </Note>
            )
          ) : (
            <RegisteredOfficeForm value={officeValue} domiciliu={solicitant.domiciliu} offices={offices} onChange={(value) => setOfficeValue(value)} onBlur={() => {}} />
          ))}

        {step === 'acord' &&
          (!flow ? (
            <div className="p-order__center">
              <Spinner size="lg" />
            </div>
          ) : !consentDone ? (
            <ConsentWizard steps={flow.steps} onComplete={() => setConsentDone(true)} />
          ) : (
            <PanelCard title="Semnătură de consimțământ">
              <div className="p-order__stack">
                <p className="p-order__muted" style={{ color: 'var(--ink)', lineHeight: 1.65 }}>
                  Prin această semnătură confirmi că ai citit, înțeles și acceptat toate declarațiile
                  de mai sus și că semnătura aplicată are valoare juridică.
                </p>
                <SignaturePad onChange={setSignature} />
              </div>
            </PanelCard>
          ))}

        {step === 'plata' && (
          <>
            <PanelCard title="Rezumat">
              <div className="p-order__summary">
                <SummaryRow label="Serviciu" value={service?.title ?? ''} />
                <SummaryRow label="Solicitant" value={`${solicitant.nume ?? ''} ${solicitant.prenume ?? ''}`.trim()} />
                <SummaryRow label="Sediu social" value={officeSummary(officeValue, offices)} />
                {!hosting && signature && <SummaryRow label="Acord" value="Semnat" />}
                <SummaryRow label="De plată" value={service?.price ?? ''} strong />
              </div>
            </PanelCard>
            <p className="p-order__muted">
              După plată, dosarul pleacă automat la Consulto. Primești pe email confirmarea și factura, iar echipa te
              contactează dacă mai e nevoie de ceva.
            </p>
            <div className="p-order__checks">
              <TermsAcceptance checked={termsAccepted} onChange={setTermsAccepted} disabled={submitting} />
              <PaymentPolicyAcceptance checked={policyAccepted} onChange={setPolicyAccepted} disabled={submitting} />
            </div>
            {error && <Note tone="neg">{error}</Note>}
          </>
        )}
      </div>

      <div className="p-order__foot">
        {missing.length > 0 && step !== 'acord' && (
          <p role="status" aria-live="polite" className="p-order__missing">
            Mai lipsește: {missing.join(', ')}.
          </p>
        )}
        <div className="p-order__actions">
          <Button variant="ghost" onClick={() => (stepIndex === 0 ? onClose() : setStepIndex((i) => i - 1))} disabled={submitting}>
            {stepIndex === 0 ? 'Renunță' : 'Înapoi'}
          </Button>
          {/* La acord, butonul apare abia după declarații: până atunci wizardul lor are pașii proprii. */}
          {(step !== 'acord' || consentDone) && (
            <Button variant="primary" onClick={next} disabled={scanning || missing.length > 0} loading={submitting}>
              {isLast ? `Plătește ${service?.price ?? ''}` : 'Continuă'}
            </Button>
          )}
        </div>
      </div>
    </>
  )
}

function officeSummary({ office }: RegisteredOfficeValue, offices: ConsultoOffice[] | null): string {
  if (office.type === 'ConsultoProvided') {
    const chosen = offices?.find((o) => o.id === office.consultoOfficeId)
    return chosen ? `Consulto · ${chosen.zona}` : 'Consulto'
  }
  if (office.type === 'Own') {
    const a = office.adresa
    return [a.strada && `Str. ${a.strada}`, a.numar && `nr. ${a.numar}`, a.localitate].filter(Boolean).join(', ')
  }
  return '—'
}

function SummaryRow({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div>
      <span>{label}</span>
      <b className={strong ? 'is-strong' : undefined}>{value}</b>
    </div>
  )
}

/** Pașii, ca bare: cât s-a făcut și cât mai e, fără etichete care nu încap pe telefon. */
function StepRail({ steps, current }: { steps: StepId[]; current: number }) {
  return (
    <div className="p-order__rail">
      <span>
        Pasul {current + 1} din {steps.length} · {STEP_TITLES[steps[current]]}
      </span>
      <div className="p-order__bars">
        {steps.map((id, i) => (
          <i key={id} className={i <= current ? 'is-on' : undefined} />
        ))}
      </div>
    </div>
  )
}
