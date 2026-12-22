import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  LuArrowLeft,
  LuArrowRight,
  LuCheck,
  LuCircleCheck,
  LuCircleDashed,
  LuClock,
  LuEllipsis,
  LuLock,
  LuLogIn,
  LuMessageSquare,
  LuPencil,
} from 'react-icons/lu'

import { ClientReferralsPanel } from '../../../components/referrals/ClientReferralsPanel'
import { CompanyFormationAdminPanel } from '../../../components/pfa/CompanyFormationAdminPanel'
import { PfaFiscalSettingsPanel } from '../../../components/pfa/PfaFiscalSettingsPanel'
import { OnboardingSectionsPanel } from '../../../components/dashboard/sections/admin/OnboardingSectionsPanel'
import { UberImportAdminPanel } from '../../../components/dashboard/sections/admin/UberImportAdminPanel'
import { ChatThread } from '../../../components/dashboard/pfa-chat/ChatThread'
import { ProfessionalChatBox } from '../../../components/dashboard/sections/ProfessionalChatBox'
import { Badge, Button, Card, Empty, IconButton, Loading, MenuItem, Note, Page, Popover, Segmented, Skeleton, Status, Tabs, useMenu, useToast, type Icon, type Tone } from '../../../components/dashboard/pfa-ui'
import { useAutoRefresh } from '../../../hooks/useAutoRefresh'
import { adminOverviewService, type AdminPfaDetail } from '../../../services/adminOverview.service'
import { chatService } from '../../../services/chat.service'
import { documentService, type DocumentExpense, type DocumentSummary } from '../../../services/document.service'
import { onboardingService, type OnboardingState, type OnboardingStep } from '../../../services/onboarding.service'
import { EstimatedTaxesCard, PriorPeriodPanel } from '../../../shared/fiscal-estimates'
import { FiscalProfilePanel } from '../../../shared/fiscal-profile'
import { openDocument } from '../../../components/common/documentViewerBus'
import { formatRegistrationType } from '../../../utils/formatters'
import { AccountingProviders, AccountingTab } from './AccountingTab'
import { AccountActionDialog, ReviewDialog, type AccountAction } from './ClientDialogs'
import { CloseAccountDialog } from './CloseAccountDialog'
import { DocumentsTab } from './DocumentsTab'
import { documentState } from './documentState'
import { FISCAL_PROFILE, STAGE, clientName, formatBani, formatDateTime, formatDay, initials, planLabel, relativeTime, stageOf, subscriptionLabel, type ClientSummary } from './clientModel'
import { useClients } from './clientsStore'

const RefreshEvery = 10_000

export type ClientTab = 'rezumat' | 'onboarding' | 'documente' | 'contabilitate' | 'fiscal' | 'mesaje' | 'abonament' | 'infiintare'

/** `section` din legăturile vechi (notificări, sarcini, e-mailuri) → tabul fișei. */
const TAB_ALIASES: Record<string, ClientTab> = {
  documents: 'documente',
  documente: 'documente',
  chat: 'mesaje',
  mesaje: 'mesaje',
  onboarding: 'onboarding',
  client: 'rezumat',
  activitate: 'rezumat',
  plati: 'abonament',
  recomandari: 'abonament',
  rapoarte: 'fiscal',
  dosar: 'infiintare',
}

function ActionsMenu({ items }: { items: Array<{ key: string; label: string; onClick: () => void; danger?: boolean; separator?: boolean } | false> }) {
  const menu = useMenu()
  return (
    <>
      <IconButton icon={LuEllipsis} outline label="Mai multe acțiuni" onClick={menu.toggle} aria-expanded={menu.open} />
      <Popover anchor={menu.anchor} onClose={menu.close} width={230} label="Mai multe acțiuni">
        {items.filter(Boolean).map((item) =>
          item ? (
            <div key={item.key}>
              {item.separator && <div className="p-menu-sep" />}
              <MenuItem
                danger={item.danger}
                onClick={() => {
                  menu.close()
                  item.onClick()
                }}
              >
                {item.label}
              </MenuItem>
            </div>
          ) : null,
        )}
      </Popover>
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children ?? '—'}</dd>
    </div>
  )
}

const STEP_ICON: Record<string, { icon: Icon; tone: Tone }> = {
  completed: { icon: LuCircleCheck, tone: 'pos' },
  pending_admin: { icon: LuClock, tone: 'warn' },
  locked: { icon: LuLock, tone: 'neutral' },
}

function StepsCard({ steps, onOpen }: { steps: OnboardingStep[]; onOpen: () => void }) {
  const done = steps.filter((step) => step.status === 'Completed').length
  return (
    <Card title="Onboarding" aside={<span className="p-small p-num p-muted">{done}/{steps.length}</span>} footer={<Button variant="link" size="sm" iconRight={LuArrowRight} onClick={onOpen}>Deschide verificarea</Button>}>
      <div className="a-progress" aria-hidden>
        <span style={{ width: `${steps.length ? (done / steps.length) * 100 : 0}%` }} />
      </div>
      <ol className="a-steplist">
        {steps.map((step) => {
          const waiting = step.status === 'AwaitingValidation'
          const meta = STEP_ICON[step.status === 'Completed' ? 'completed' : waiting ? 'pending_admin' : step.status === 'Locked' ? 'locked' : 'x'] ?? { icon: LuCircleDashed, tone: 'accent' as Tone }
          const StepIcon = meta.icon
          return (
            <li key={step.key} className={`a-step a-step--${meta.tone}`}>
              <StepIcon aria-hidden />
              <span className="p-ellipsis">{step.label}</span>
              {waiting && <Badge tone="warn">De verificat</Badge>}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/** Ce așteaptă de la admin, cu un buton pentru fiecare. Gol = nimic de făcut. */
function TodoCard({ items }: { items: Array<{ key: string; label: ReactNode; action: string; onClick: () => void; tone?: Tone }> }) {
  if (!items.length) return null
  return (
    <Card title="De făcut" bare className="a-todo">
      <ul className="p-list">
        {items.map((item) => (
          <li key={item.key} className="a-todo__row">
            <span className={`p-dot a-dot--${item.tone ?? 'warn'}`} aria-hidden />
            <span style={{ flex: 1, minWidth: 0 }}>{item.label}</span>
            <Button size="sm" variant="secondary" onClick={item.onClick}>
              {item.action}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function MessagesTab({ client }: { client: ClientSummary }) {
  const [channel, setChannel] = useState<'support' | 'accountant'>('support')
  const getRoom = useCallback(async () => ({ roomId: await chatService.getOrCreateRoom(client.userId) }), [client.userId])
  return (
    <div className="p-stack">
      <Segmented label="Conversația" value={channel} onChange={setChannel} options={[
        { value: 'support', label: 'Suport' },
        { value: 'accountant', label: 'Contabil' },
      ]} />
      {channel === 'support' ? (
        <div className="a-chat">
          <ChatThread key={client.userId} getRoom={getRoom} title={clientName(client)} noAgentText="Conversația nu a putut fi deschisă." />
        </div>
      ) : (
        <div className="a-legacy">
          <ProfessionalChatBox clientUserId={client.userId} clientName={clientName(client)} />
        </div>
      )}
    </div>
  )
}

/**
 * Fișa clientului: tot ce ține de un client, într-un singur loc. Înainte erau trei ecrane —
 * dosarul din „Onboarding”, contul din „PFA înrolate” și fișa contabilă din „Clienți PFA → Fișe
 * contabile” — fiecare cu lista lui de clienți și cu drumul lui înapoi.
 */
export function ClientPage({ client, onBack, onImpersonate }: { client: ClientSummary; onBack: () => void; onImpersonate: (client: ClientSummary) => void }) {
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const { reload: reloadClients, patch } = useClients()
  const name = clientName(client)
  const stage = STAGE[stageOf(client)]
  const pending = client.hasRegistration && client.status.toLowerCase() === 'pending'

  const [detail, setDetail] = useState<AdminPfaDetail | null>(null)
  const [documents, setDocuments] = useState<DocumentSummary[]>([])
  const [docsLoaded, setDocsLoaded] = useState(false)
  const [docsError, setDocsError] = useState<string | null>(null)
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null)
  const [onboardingKey, setOnboardingKey] = useState(0)
  const [busyDoc, setBusyDoc] = useState<string | null>(null)
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [review, setReview] = useState<'Approved' | 'Rejected' | null>(null)
  const [action, setAction] = useState<AccountAction | null>(null)
  const [closing, setClosing] = useState(false)

  const formation = client.registrationType === 'NuAmPfa'
  const tabs: Array<{ value: ClientTab; label: string; count?: number; warn?: boolean }> = [
    { value: 'rezumat', label: 'Rezumat' },
    { value: 'onboarding', label: 'Onboarding', count: onboarding?.steps.filter((step) => step.status === 'AwaitingValidation').length, warn: true },
    { value: 'documente', label: 'Documente', count: documents.filter((doc) => documentState(doc) === 'pending').length, warn: true },
    ...(client.hasRegistration ? [{ value: 'contabilitate' as const, label: 'Contabilitate' }, { value: 'fiscal' as const, label: 'Fiscal' }] : []),
    { value: 'mesaje', label: 'Mesaje' },
    ...(client.hasRegistration ? [{ value: 'abonament' as const, label: 'Abonament' }] : []),
    ...(formation && client.hasRegistration ? [{ value: 'infiintare' as const, label: 'Înființare' }] : []),
  ]
  const rawTab = params.get('sectiune') ? 'contabilitate' : (TAB_ALIASES[params.get('section') ?? ''] ?? (params.get('section') as ClientTab | null))
  // Un client încă în onboarding se deschide pe verificare: acolo e lucrul de făcut.
  const defaultTab: ClientTab = stageOf(client) === 'onboarding' && client.hasRegistration ? 'onboarding' : 'rezumat'
  const tab: ClientTab = tabs.some((item) => item.value === rawTab) ? (rawTab as ClientTab) : defaultTab

  const openTab = (next: ClientTab) => {
    const search = new URLSearchParams(params)
    for (const key of ['section', 'sectiune', 'luna', 'pfa', 'declaratie', 'document', 'cheltuieli']) search.delete(key)
    search.set('tab', 'clienti')
    search.set('user', client.userId)
    if (next === 'contabilitate') search.set('sectiune', 'luna')
    else if (next !== defaultTab) search.set('section', next)
    setParams(search)
  }

  /** Din tabul Documente, la cheltuiala justificată: luna ei, lista „Asociate”. */
  const openExpense = (expense: DocumentExpense) => {
    const search = new URLSearchParams(params)
    for (const key of ['section', 'pfa', 'declaratie', 'document']) search.delete(key)
    search.set('sectiune', 'cheltuieli')
    search.set('luna', expense.date.slice(0, 7))
    search.set('cheltuieli', 'asociate')
    setParams(search)
  }

  // Încărcările pun starea doar în callback-urile promisiunii, ca efectul de mai jos să nu
  // declanșeze randări în cascadă.
  const { userId, id: registrationId, hasRegistration } = client
  const loadDocuments = () =>
    documentService
      .getByUser(userId)
      .then(
        (items) => {
          setDocuments(items)
          setDocsError(null)
        },
        () => setDocsError('Documentele nu au putut fi încărcate.'),
      )
      .finally(() => setDocsLoaded(true))
  const loadDetail = () =>
    hasRegistration
      ? adminOverviewService.getPfaDetails(registrationId).then(
          (next) => {
            if (next) setDetail(next)
          },
          () => {},
        )
      : Promise.resolve()
  const loadOnboarding = () =>
    onboardingService.getForRegistration(registrationId).then(
      (next) => {
        if (next) setOnboarding(next)
      },
      () => {},
    )

  useEffect(() => {
    void loadDocuments()
    void loadDetail()
    void loadOnboarding()
    // Doar la schimbarea clientului; reîmprospătarea periodică e mai jos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, registrationId, hasRegistration])

  const refresh = async () => {
    if (tab === 'onboarding') setOnboardingKey((key) => key + 1)
    await Promise.all([loadDocuments(), loadDetail(), tab === 'onboarding' ? null : loadOnboarding()])
  }
  useAutoRefresh(refresh, RefreshEvery, tab === 'rezumat' || tab === 'documente' || tab === 'onboarding')

  const setDocStatus = async (id: string, status: 'Verified' | 'Rejected', note?: string) => {
    setBusyDoc(id)
    try {
      await documentService.updateStatus(id, status, note)
      setDocuments((docs) => docs.map((doc) => (doc.id === id ? { ...doc, status, reviewNote: status === 'Rejected' ? (note ?? null) : null } : doc)))
      toast(status === 'Verified' ? 'Document aprobat.' : 'Document respins.', 'success')
      setOnboardingKey((key) => key + 1)
      void loadOnboarding()
      return true
    } catch {
      toast('Nu am putut salva verificarea documentului.', 'error')
      return false
    } finally {
      setBusyDoc(null)
    }
  }

  const open = (doc: DocumentSummary) => {
    setOpeningId(doc.id)
    openDocument(doc.id, doc.originalFileName)
    setOpeningId(null)
  }
  const download = async (doc: DocumentSummary) => {
    setDownloadingId(doc.id)
    try {
      await documentService.downloadAndSave(doc.id, doc.originalFileName)
    } finally {
      setDownloadingId(null)
    }
  }

  const steps = onboarding?.steps ?? []
  const awaitingSteps = steps.filter((step) => step.status === 'AwaitingValidation')
  const docsToReview = documents.filter((doc) => documentState(doc) === 'pending').length
  const suspended = (detail?.accountStatus ?? client.accountStatus).toLowerCase().includes('suspend')
  const subscription = subscriptionLabel(client.subscriptionStatus)
  const profile = FISCAL_PROFILE[client.fiscalProfileStatus] ?? FISCAL_PROFILE.NOT_STARTED
  const address = [[client.street, client.number].filter(Boolean).join(' '), client.city, client.county].filter(Boolean).join(', ')

  const todo = [
    pending && { key: 'approve', label: 'Dosarul PFA așteaptă aprobarea', action: 'Aprobă', onClick: () => setReview('Approved') },
    awaitingSteps.length > 0 && { key: 'steps', label: `${awaitingSteps.map((step) => step.label).join(', ')}: de validat`, action: 'Verifică', onClick: () => openTab('onboarding') },
    docsToReview > 0 && { key: 'docs', label: `${docsToReview} ${docsToReview === 1 ? 'document' : 'documente'} de verificat`, action: 'Vezi', onClick: () => openTab('documente') },
    client.hasRegistration && !client.deletedAtUtc && client.fiscalProfileStatus !== 'COMPLETED' && { key: 'profile', label: `Profil fiscal ${profile.label.toLowerCase()}`, action: 'Deschide', onClick: () => openTab('fiscal'), tone: 'accent' as Tone },
    (detail?.failedPayments ?? 0) > 0 && { key: 'payments', label: `${detail!.failedPayments} ${detail!.failedPayments === 1 ? 'plată eșuată' : 'plăți eșuate'}`, action: 'Abonament', onClick: () => openTab('abonament'), tone: 'neg' as Tone },
    (detail?.missingMonthlyDocuments ?? 0) > 0 && { key: 'monthly', label: `${detail!.missingMonthlyDocuments} documente lunare lipsă`, action: 'Contabilitate', onClick: () => openTab('contabilitate'), tone: 'accent' as Tone },
  ].filter(Boolean) as Array<{ key: string; label: string; action: string; onClick: () => void; tone?: Tone }>

  return (
    <Page className="a-client">
      <header className="a-client__head">
        <button type="button" className="a-backbtn p-desktop-only" onClick={onBack} aria-label="Înapoi la clienți">
          <LuArrowLeft aria-hidden />
        </button>
        <span className="a-client__avatar" aria-hidden>
          {initials(name) || '?'}
        </span>
        <div className="a-client__title">
          <div className="p-row p-row--wrap" style={{ gap: 10 }}>
            <h1>{detail?.companyName ?? name}</h1>
            <Status tone={stage.tone}>{stage.label}</Status>
          </div>
          <div className="a-client__line">
            {[client.userEmail, detail?.phone || client.phone, client.cui && `CUI ${client.cui}`].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div className="a-client__actions">
          {pending && (
            <Button variant="primary" icon={LuCheck} onClick={() => setReview('Approved')}>
              Aprobă dosarul
            </Button>
          )}
          {!client.deletedAtUtc && (
            <Button variant={pending ? 'secondary' : 'primary'} icon={LuLogIn} onClick={() => onImpersonate(client)}>
              Intră în cont
            </Button>
          )}
          <IconButton icon={LuMessageSquare} outline label="Mesaje" onClick={() => openTab('mesaje')} />
          <ActionsMenu
            items={[
              pending && { key: 'reject', label: 'Respinge dosarul', danger: true, onClick: () => setReview('Rejected') },
              client.hasRegistration && { key: 'plan', label: 'Schimbă planul', onClick: () => setAction('plan') },
              client.hasRegistration && { key: 'discount', label: 'Aplică o reducere', onClick: () => setAction('discount') },
              client.hasRegistration && { key: 'note', label: 'Note interne', onClick: () => setAction('note') },
              client.hasRegistration && (suspended
                ? { key: 'reactivate', label: 'Reactivează contul', separator: true, onClick: () => setAction('reactivate') }
                : { key: 'suspend', label: 'Suspendă contul', separator: true, danger: true, onClick: () => setAction('suspend') }),
              { key: 'close', label: client.deletedAtUtc ? 'Redeschide contul' : 'Închide contul', danger: !client.deletedAtUtc, separator: !client.hasRegistration, onClick: () => setClosing(true) },
            ]}
          />
        </div>
      </header>

      <Tabs label="Secțiunile fișei" value={tab} onChange={openTab} items={tabs} />

      {tab === 'rezumat' && (
        <div className="a-client__grid">
          <div className="p-stack">
            <TodoCard items={todo} />
            <div className="p-stats a-stats">
              <div className="p-stat">
                <div className="p-stat__label">Abonament</div>
                <div className="a-stat__value"><Status tone={subscription.tone}>{subscription.label}</Status></div>
              </div>
              <div className="p-stat">
                <div className="p-stat__label">Plan</div>
                <div className="a-stat__value">{detail?.plan ?? planLabel(client.subscriptionPlan)}</div>
              </div>
              <div className="p-stat">
                <div className="p-stat__label">Luna curentă</div>
                <div className="a-stat__value">{detail?.currentMonthStatus ?? '—'}</div>
              </div>
              <div className="p-stat">
                <div className="p-stat__label">Ultima activitate</div>
                <div className="a-stat__value">{relativeTime(client.lastActivityAtUtc)}</div>
              </div>
            </div>
            <Card title="Activitate" bare>
              {!detail && client.hasRegistration ? (
                <div style={{ padding: 16 }}>
                  <Skeleton h={40} />
                </div>
              ) : detail?.activityLog?.length ? (
                <ul className="p-list a-activity">
                  {detail.activityLog.slice(0, 12).map((event) => (
                    <li key={event.id}>
                      <div>{event.description}</div>
                      <div className="p-subtle p-xs">
                        {event.performedBy} · {formatDateTime(event.createdAtUtc)}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="Nicio activitate" />
              )}
            </Card>
          </div>
          <div className="p-stack">
            {steps.length > 0 && !client.onboardingCompletedAtUtc && <StepsCard steps={steps} onOpen={() => openTab('onboarding')} />}
            <Card title="Date client">
              <dl className="a-facts a-facts--stack">
                <Fact label="Nume">{client.fullName || client.userName}</Fact>
                <Fact label="Email">{client.userEmail}</Fact>
                <Fact label="Telefon">{detail?.phone || client.phone}</Fact>
                <Fact label="CUI">{client.cui}</Fact>
                <Fact label="Sediu">{address || null}</Fact>
                <Fact label="Tip">{formatRegistrationType(client.registrationType)}</Fact>
                {client.contractDuration ? <Fact label="Comodat">{`${client.contractDuration} ani${client.isOwner ? ', proprietar' : ''}`}</Fact> : null}
                <Fact label="Client din">{formatDay(client.createdAtUtc)}</Fact>
              </dl>
            </Card>
            {client.hasRegistration && (
              <Card title="Note interne" aside={<IconButton icon={LuPencil} size="sm" label="Editează notele" onClick={() => setAction('note')} />}>
                <p className={detail?.internalNote ? undefined : 'p-subtle'} style={{ whiteSpace: 'pre-wrap' }}>
                  {detail?.internalNote || 'Fără note.'}
                </p>
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === 'onboarding' && (
        <div className="a-legacy">
          {!docsLoaded ? (
            <Loading />
          ) : (
            <OnboardingSectionsPanel
              pfaId={client.id}
              pfaStatus={client.status}
              hasRegistration={client.hasRegistration}
              clientUserId={client.userId}
              documents={documents}
              statusUpdatingDocId={busyDoc}
              openingId={openingId}
              downloadingId={downloadingId}
              onUpdateDocStatus={setDocStatus}
              onOpenDocument={open}
              onDownload={(doc) => void download(doc)}
              onOpenPfaApproveDialog={() => setReview('Approved')}
              onSnackbar={(message, severity) => toast(message, severity)}
              onDocumentsChanged={loadDocuments}
              refreshKey={onboardingKey}
              onStateChange={setOnboarding}
            />
          )}
        </div>
      )}

      {tab === 'documente' && (
        <DocumentsTab documents={documents} loading={!docsLoaded} error={docsError} busyId={busyDoc} openingId={openingId} downloadingId={downloadingId} onSetStatus={setDocStatus} onOpen={open} onDownload={(doc) => void download(doc)} onOpenExpense={client.hasRegistration ? openExpense : undefined} />
      )}

      {tab === 'contabilitate' && (
        <AccountingProviders>
          <AccountingTab pfaId={client.id} clientName={name} />
        </AccountingProviders>
      )}

      {tab === 'fiscal' && (
        <div className="a-legacy p-stack">
          <FiscalProfilePanel mode="admin" pfaId={client.id} />
          <EstimatedTaxesCard mode="admin" pfaId={client.id} />
          <PriorPeriodPanel mode="admin" pfaId={client.id} />
          <PfaFiscalSettingsPanel pfaId={client.id} editable clientUserId={client.userId} />
          {pending ? null : <UberImportAdminPanel pfaRegistrationId={client.id} clientName={name} />}
        </div>
      )}

      {tab === 'mesaje' && <MessagesTab client={client} />}

      {tab === 'abonament' && (
        <div className="p-stack">
          <Card title="Abonament" aside={<div className="p-row" style={{ gap: 6 }}><Button size="sm" onClick={() => setAction('plan')}>Schimbă planul</Button><Button size="sm" variant="ghost" onClick={() => setAction('discount')}>Reducere</Button></div>}>
            {!detail ? (
              <Skeleton h={80} />
            ) : (
              <dl className="a-facts">
                <Fact label="Plan">{detail.plan || planLabel(client.subscriptionPlan)}</Fact>
                <Fact label="Preț">{detail.priceBani == null ? null : formatBani(detail.priceBani)}</Fact>
                <Fact label="Stare">{detail.subscriptionStatus || subscription.label}</Fact>
                <Fact label="Început">{formatDay(detail.subscriptionStartedAtUtc)}</Fact>
                <Fact label="Următoarea plată">{formatDay(detail.nextPaymentAtUtc)}</Fact>
                <Fact label="Ultima plată">{formatDay(detail.lastPaymentAtUtc)}</Fact>
                <Fact label="Plăți eșuate">{String(detail.failedPayments ?? 0)}</Fact>
                <Fact label="Reducere">{detail.activeDiscount || null}</Fact>
              </dl>
            )}
          </Card>
          <div className="a-legacy">
            <ClientReferralsPanel userId={client.userId} />
          </div>
        </div>
      )}

      {tab === 'infiintare' && (
        <div className="a-legacy">
          <CompanyFormationAdminPanel key={client.id} pfaId={client.id} />
        </div>
      )}

      {client.deletedAtUtc && <Note tone="neg">Cont închis {formatDay(client.deletedAtUtc)}. Datele rămân păstrate.</Note>}

      <ReviewDialog
        key={`review-${review}`}
        client={client}
        action={review}
        documents={documents}
        onClose={() => setReview(null)}
        onDone={(status) => {
          setReview(null)
          patch(client.id, { status })
          toast(status === 'Approved' ? 'Dosarul a fost aprobat.' : 'Dosarul a fost respins.', 'success')
          setOnboardingKey((key) => key + 1)
          void loadOnboarding()
          void reloadClients()
        }}
      />
      {action && (
        <AccountActionDialog
          key={action}
          client={client}
          action={action}
          note={detail?.internalNote ?? ''}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null)
            toast('Modificarea a fost salvată.', 'success')
            void loadDetail()
            void reloadClients()
          }}
        />
      )}
      <CloseAccountDialog
        target={closing ? { userId: client.userId, name, action: client.deletedAtUtc ? 'reopen' : 'close' } : null}
        onClose={() => setClosing(false)}
        onDone={(message) => {
          setClosing(false)
          toast(message, 'success')
          void reloadClients()
        }}
      />
    </Page>
  )
}
