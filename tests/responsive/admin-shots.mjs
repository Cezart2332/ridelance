// Capturi ale panoului de admin pe date mock (fără backend), pentru verificarea redesign-ului.
//
//   node tests/responsive/admin-shots.mjs [pagina1,pagina2]
//   ADMIN_THEME=dark  ADMIN_WIDTH=390  ADMIN_OUT=test-results/admin/dark-390
//
// Serverul de dezvoltare trebuie să ruleze (npm run dev, 5173).
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const base = process.env.ADMIN_BASE ?? 'http://localhost:5173'
const theme = process.env.ADMIN_THEME ?? 'light'
const width = Number(process.env.ADMIN_WIDTH ?? 1440)
const out = process.env.ADMIN_OUT ?? `test-results/admin/${theme}-${width}`
const only = process.argv[2]?.split(',')
const mobile = width < 768

const pages = {
  '01-acasa': '/admin?tab=overview',
  '02-clienti': '/admin?tab=clienti&filtru=all',
  '03-client-onboarding': '/admin?tab=clienti&user=u-andrei',
  '04-client-rezumat': '/admin?tab=clienti&user=u-maria&section=rezumat',
  '05-client-documente': '/admin?tab=clienti&user=u-andrei&section=documente',
  '06-client-contabilitate': '/admin?tab=clienti&user=u-maria&sectiune=luna',
  '07-client-mesaje': '/admin?tab=clienti&user=u-maria&section=mesaje',
  '08-mesaje': '/admin?tab=chat&user=u-maria',
  '09-contabilitate': '/admin?tab=contab_azi',
  '10-clienti-srl': '/admin?tab=clienti&tip=srl',
  '11-masini': '/admin?tab=masini',
  ...(mobile ? { '12-meniu': '/admin?tab=meniu' } : {}),
}

const day = (offset) => new Date(Date.UTC(2026, 11, 5, 9, 0) - offset * 86_400_000).toISOString()

const pfa = (id, name, extra = {}) => ({
  id: `pfa-${id}`,
  userId: `u-${id}`,
  userName: name,
  userEmail: `${id}@example.test`,
  fullName: name,
  phone: '0722 123 456',
  registrationType: 'AmPfa',
  status: 'Approved',
  accountStatus: 'Activ',
  documentCount: 6,
  awaitingAdminAction: false,
  onboardingCompletedAtUtc: day(90),
  createdAtUtc: day(120),
  lastActivityAtUtc: day(1),
  subscriptionStatus: 'Active',
  subscriptionPlan: 'pfa-full',
  fiscalProfileStatus: 'COMPLETED',
  deletedAtUtc: null,
  cui: null,
  ...extra,
})

const clients = [
  pfa('andrei', 'Andrei Ionescu', { status: 'Pending', accountStatus: 'În onboarding', awaitingAdminAction: true, onboardingCompletedAtUtc: null, subscriptionStatus: 'Trial', lastActivityAtUtc: day(0.05), fiscalProfileStatus: 'NOT_STARTED' }),
  pfa('elena', 'Elena Dumitrescu', { status: 'Pending', accountStatus: 'În onboarding', awaitingAdminAction: true, onboardingCompletedAtUtc: null, subscriptionStatus: null, lastActivityAtUtc: day(0.3), fiscalProfileStatus: 'DRAFT' }),
  pfa('maria', 'Maria Popescu', { cui: '45123987', lastActivityAtUtc: day(0.1) }),
  pfa('radu', 'Radu Constantin', { cui: '44100231', subscriptionPlan: 'pfalone', lastActivityAtUtc: day(2) }),
  pfa('ioana', 'Ioana Marinescu', { cui: '43988120', lastActivityAtUtc: day(3), awaitingAdminAction: true }),
  pfa('mihai', 'Mihai Stan', { cui: '42011876', subscriptionStatus: 'PastDue', lastActivityAtUtc: day(6) }),
  pfa('cristina', 'Cristina Vasile', { cui: '41877002', subscriptionStatus: 'Cancelled', accountStatus: 'Inactiv', lastActivityAtUtc: day(40) }),
  pfa('george', 'George Enache', { cui: '40933455', accountStatus: 'Suspendat', subscriptionStatus: 'PastDue', lastActivityAtUtc: day(12) }),
  pfa('alex', 'Alexandru Pavel', { registrationType: 'NuAmPfa', status: 'Pending', accountStatus: 'În onboarding', onboardingCompletedAtUtc: null, subscriptionStatus: null, lastActivityAtUtc: day(5), fiscalProfileStatus: 'NOT_STARTED' }),
  pfa('dan', 'Dan Moldovan', { cui: '39811200', deletedAtUtc: day(20), accountStatus: 'Închis', subscriptionStatus: 'Cancelled', lastActivityAtUtc: day(25) }),
]

const payments = [
  ['Maria Popescu', 'Abonament PFA Full', 14900, 'Reușită', 0.2],
  ['Radu Constantin', 'Abonament PFAlone', 4900, 'Reușită', 0.6],
  ['Ioana Marinescu', 'Abonament PFA Full', 14900, 'Reușită', 1.1],
  ['Firma Alfa SRL', 'Abonament Fleet', 29900, 'Reușită', 1.4],
  ['Mihai Stan', 'Abonament PFA Full', 14900, 'Eșuată', 2],
  ['Cristina Vasile', 'Asigurare RCA', 89000, 'Reușită', 3],
].map(([client, productOrService, amountBani, status, ago], index) => ({
  id: `pay-${index}`, client, productOrService, paymentType: 'Card', amountBani, status, dateUtc: day(ago), paymentMethod: 'Card',
  failureReason: status === 'Eșuată' ? 'Fonduri insuficiente (insufficient_funds)' : null,
}))

const overview = {
  generatedAtUtc: day(0),
  financialKpis: { totalCurrentMonthRevenueBani: 1845200, estimatedMonthlyRecurringRevenueBani: 1345000, oneTimeCurrentMonthRevenueBani: 500200, partnerCommissionsBani: 0, successfulPayments: 32, failedPayments: 2 },
  revenueCategories: [
    { label: 'Abonamente PFA', amountBani: 1345000, count: 32 },
    { label: 'Servicii', amountBani: 312000, count: 9 },
    { label: 'Abonamente SRL', amountBani: 129600, count: 4 },
    { label: 'Anunțuri extra', amountBani: 58600, count: 6 },
  ],
  pfaSubscriptions: [], carSubscriptions: [], srlSubscriptions: [],
  recentPayments: payments,
  failedPayments: payments.filter((row) => row.status === 'Eșuată'),
  serviceSales: [
    { id: 's1', client: 'Maria Popescu', service: 'Înființare PFA', priceBani: 49900, paymentStatus: 'Plătit', deliveryStatus: 'În lucru', responsible: 'Ana', orderedAtUtc: day(1) },
    { id: 's2', client: 'Radu Constantin', service: 'Atestat ARR', priceBani: 41600, paymentStatus: 'Plătit', deliveryStatus: 'Livrat', responsible: 'Ana', orderedAtUtc: day(4) },
  ],
  enrolledPfas: [],
  carStats: { totalListed: 42, paidActive: 28, pendingReview: 3, failedPayment: 1, leadsGenerated: 86, monthlyRevenueBani: 134500 },
  pfaStats: { totalEnrolled: 38, active: 32, newRequests: 4, clientBlocked: 1, inactive: 6, failedPayment: 2, inOnboarding: 6, deleted: 3 },
  srlStats: { totalEnrolled: 5, active: 3, inactive: 1, deleted: 1, inOnboarding: 1, failedPayment: 0, subscriptionMonthlyRevenueBani: 89700, carsTotal: 18, carsPublished: 12, paidExtraListings: 2, extraListingsRevenueBani: 6000, extraListingsPayments: 2 },
}

const tasks = [
  { id: 't1', pfaRegistrationId: 'pfa-radu', pfaUserId: 'u-radu', pfaName: 'Radu Constantin', email: 'radu@example.test', phone: '0722 123 456', taxYear: 2026, reason: 'PROFILE_INCOMPLETE_30D', state: 'OPEN', ownerUserId: null, ownerName: null, callOutcome: null, rescheduledToUtc: null, createdAtUtc: day(2), closedAtUtc: null, profileStatus: 'NOT_STARTED' },
  { id: 't2', pfaRegistrationId: 'pfa-mihai', pfaUserId: 'u-mihai', pfaName: 'Mihai Stan', email: 'mihai@example.test', phone: '0733 555 010', taxYear: 2026, reason: 'PROFILE_INCOMPLETE_30D', state: 'RESCHEDULED', ownerUserId: 'admin', ownerName: 'Cezar', callOutcome: 'Nu a răspuns, revin mâine.', rescheduledToUtc: '2026-12-06T08:00:00Z', createdAtUtc: day(5), closedAtUtc: null, profileStatus: 'DRAFT' },
]

const documents = [
  ['identity', 'Carte de identitate.pdf', 'CarteIdentitate', 'Pending'],
  ['license', 'Permis de conducere.pdf', 'PermisConducere', 'Verified'],
  ['record', 'Cazier judiciar.pdf', 'Cazier', 'Pending'],
  ['attest', 'Atestat transport.pdf', 'AtestatArr', 'Rejected'],
  ['cert', 'Certificat înregistrare.pdf', 'CertificatInregistrare', 'Verified'],
].map(([id, originalFileName, category, status], index) => ({
  id, originalFileName, category, status, fileSize: 120400 + index * 9000, uploadedAtUtc: day(index + 0.2), aiStatus: 'Read', aiRequiresManualReview: false,
  origin: 'UserUpload', isUserFacing: true, contentType: 'application/pdf', reviewNote: status === 'Rejected' ? 'Atestatul e expirat. Încarcă-l pe cel reînnoit.' : null,
}))

const detail = (client) => ({
  id: client.id, userId: client.userId, companyName: `${client.userName} PFA`, holderName: client.userName, email: client.userEmail, phone: client.phone,
  accountStatus: client.accountStatus, plan: 'PFA Full', subscriptionStatus: client.subscriptionStatus ?? '—', registrationType: client.registrationType,
  currentMonthStatus: 'Documente primite', lastActivityLabel: 'acum 2 ore', priceBani: 14900, subscriptionStartedAtUtc: day(90), nextPaymentAtUtc: '2026-12-28T00:00:00Z',
  lastPaymentAtUtc: day(7), failedPayments: 0, activeDiscount: null, customerAgeLabel: '4 luni', lastProcessedMonth: '2026-10', missingMonthlyDocuments: client.userId === 'u-maria' ? 2 : 0,
  documentsToReview: 2, internalNote: client.userId === 'u-maria' ? 'Preferă să fie sunată după ora 17.' : '',
  activityLog: [
    { id: 'a1', description: 'A încărcat extrasul bancar pentru noiembrie.', performedBy: client.userName, createdAtUtc: day(0.1) },
    { id: 'a2', description: 'Contabilul a procesat luna octombrie.', performedBy: 'Ana Contabil', createdAtUtc: day(3) },
    { id: 'a3', description: 'Plata abonamentului a reușit.', performedBy: 'Stripe', createdAtUtc: day(7) },
  ],
})

const onboarding = (client) => ({
  pfaRegistrationId: client.id,
  pfaStatus: client.status,
  sections: [],
  steps: client.onboardingCompletedAtUtc
    ? ['eligibility', 'pfa', 'fiscal', 'arr_fleet'].map((key) => ({ key, status: 'Completed', state: 'completed' }))
    : [
        { key: 'eligibility', status: 'Completed', state: 'completed' },
        { key: 'pfa', status: 'AwaitingValidation', state: 'pending_admin' },
        { key: 'fiscal', status: 'InProgress', state: 'available' },
        { key: 'arr_fleet', status: 'Locked', state: 'locked' },
      ],
})

const chat = [
  ['u-maria', 'Maria Popescu', 'Client', 'Bună! Am încărcat extrasul pe noiembrie, îmi confirmați că e în regulă?', 0.4],
  ['admin', 'Cezar', 'Admin', 'Bună, Maria! L-am văzut, e complet. Contabilul îl procesează azi.', 0.35],
  ['u-maria', 'Maria Popescu', 'Client', 'Mulțumesc mult!', 0.3],
].map(([senderId, senderName, senderRole, content, ago], index) => ({ id: `m${index}`, senderId, senderName, senderRole, content, sentAtUtc: day(ago), isRead: true, attachment: null }))

const firms = [
  ['alfa', 'Firma Alfa SRL', { carsTotal: 6, carsPublished: 4 }],
  ['beta', 'Beta Rent SRL', { subscriptionActive: false, subscriptionStatus: 'Anulat' }],
  ['gama', 'Gama Fleet SRL', { enrolled: false, onboardingStep: 2, subscriptionActive: false, subscriptionStatus: 'Fără abonament' }],
  ['delta', 'Delta Auto SRL', { carsTotal: 11, carsPublished: 9 }],
].map(([id, companyName, extra]) => ({
  userId: `firm-${id}`, companyName, cui: `RO4000${id.length}12`, contactName: 'Ion Pop', email: `${id}@firma.test`, phone: '0733000000', plan: 'Fleet', subscriptionStatus: 'Activ',
  billingCycle: 'Lunar', nextBillingDateUtc: '2026-12-28T00:00:00Z', subscriptionActive: true, enrolled: true, onboardingStep: 7, carsTotal: 3, carsPublished: 2, paidExtraListings: 0,
  includedListings: 10, companySlug: `firma-${id}`, createdAtUtc: day(200), lastActivityAtUtc: day(2), deletedAtUtc: null, deletionReason: null, ...extra,
}))

const accountingClients = clients
  .filter((client) => client.onboardingCompletedAtUtc && !client.deletedAtUtc)
  .map((client, index) => ({
    pfaId: client.id, userId: client.userId, name: `${client.userName.toUpperCase()} PFA`, cui: client.cui ?? '12345674', email: client.userEmail, stage: 'ACTIVE',
    monthStatus: ['MISSING_DOCUMENTS', 'NEEDS_REVIEW', 'NOT_PROCESSED', 'READY', 'NOT_PROCESSED', 'READY'][index % 6],
    reason: index % 6 === 0 ? 'Lipsește extrasul bancar.' : null, declarations: {}, bankStatus: null, unreadMessages: index === 0 ? 1 : 0,
  }))

const summary = (client) => ({
  id: client.id, name: `${client.userName.toUpperCase()} PFA`, cui: client.cui ?? '12345674', realSystem: true, vatPayer: false, art317: false, art317ActivationDate: null,
  platforms: ['UBER', 'BOLT'], engagement: { status: 'ACTIVE', startDate: '2026-01-01', endDate: null }, currentPeriod: '2026-11', currentMonthStatus: 'NEEDS_REVIEW',
  cash: { status: 'NOT_REQUIRED_CURRENT_CONFIGURATION', cashRequested: false, cashEnabled: false, activationDate: null, verifiedBy: null, evidenceFile: null },
  readOnly: false, retentionUntil: null, client: { userId: client.userId, email: client.userEmail, phone: null },
})

/** Răspunsurile API: rutele specifice întâi; orice altceva primește 404, ca un endpoint lipsă. */
function respond(path, method) {
  if (path === '/users/refresh-token') return { accessToken: 'test', userId: 'admin', role: 'Admin' }
  if (path === '/users/profile') return { firstName: 'Cezar', lastName: 'Turliu', email: 'admin@example.test', role: 'Admin' }
  if (path === '/notifications') return []
  if (path === '/pfa-registrations') return { items: clients }
  if (path === '/admin/overview') return overview
  if (path === '/admin/tasks') return tasks
  if (path === '/admin/srl-accounts') return firms
  if (path === '/documents') return documents
  if (path === '/accounting/clients') return accountingClients
  if (path === '/accounting/platform-inbox') return []
  if (path === '/chat/rooms' && method === 'POST') return { roomId: 'room-1' }
  if (/^\/chat\/rooms\/[^/]+\/messages/.test(path)) return { messages: chat, totalCount: chat.length }
  let match = /^\/admin\/pfas\/([^/]+)\/details$/.exec(path)
  if (match) return detail(clients.find((client) => client.id === match[1]) ?? clients[0])
  match = /^\/pfa-registrations\/([^/]+)\/onboarding$/.exec(path)
  if (match) return onboarding(clients.find((client) => client.id === match[1]) ?? clients[0])
  match = /^\/accounting\/pfas\/([^/]+)\/summary$/.exec(path)
  if (match) return summary(clients.find((client) => client.id === match[1]) ?? clients[2])
  if (path === '/cars/admin') return []
  if (/^\/accounting\/pfas\/[^/]+\/(platform-documents|declarations)$/.test(path)) return []
  return undefined
}

mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: process.env.ADMIN_BROWSER ?? 'msedge' })
const context = await browser.newContext({
  viewport: { width, height: mobile ? 844 : 900 },
  deviceScaleFactor: mobile ? 2 : 1,
  isMobile: mobile,
  hasTouch: mobile,
})
await context.addInitScript((value) => {
  try {
    localStorage.setItem('rl-panel-theme', value)
    localStorage.setItem('ridelance.cookies', JSON.stringify({ choice: 'all', version: 1, at: Date.now() }))
  } catch { /* fără stocare */ }
}, theme)
await context.route('http://localhost:5000/**', (route) => {
  const url = new URL(route.request().url())
  const json = respond(url.pathname, route.request().method())
  return json === undefined ? route.fulfill({ status: 404, json: { title: 'Not found' } }) : route.fulfill({ json })
})
const page = await context.newPage()
page.on('pageerror', (error) => console.error(`  ! ${error.message}`))
await page.clock.setFixedTime(new Date('2026-12-05T11:00:00+02:00'))

for (const name of only ?? Object.keys(pages)) {
  await page.goto(`${base}${pages[name]}`)
  await page.waitForSelector('.p-page, .p-head, h1', { timeout: 60_000 }).catch(() => {})
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(1200)
  await page.addStyleTag({ content: '.p-shell{position:relative!important;inset:auto!important;min-height:100vh;overflow:visible!important}.p-side{position:relative!important;top:auto!important;height:auto!important;align-self:stretch}.p-content{overflow:visible!important}.p-main{min-height:100vh}.p-tabbar{position:relative!important}' })
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true })
  console.log(`  ✓ ${name}`)
}
await browser.close()
