import type { Page, Route } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const API = 'http://localhost:5000'

/**
 * Sesiunea unui PFA cu date plauzibile, pentru capturile dashboardului (`pfa-shots.mjs`) și
 * pentru orice test care vrea paginile pline, nu goale. Trece poarta de acces (PFA aprobat,
 * onboarding validat, abonament activ) și dă fiecărei pagini o lună de activitate.
 *
 * Doar sintaxă care se poate șterge (fără enum/namespace): Node o rulează direct, fără build.
 */

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

const wave = (i: number, base: number, amp: number) => Math.round(base + amp * Math.sin(i / 2.3) + ((i * 37) % 11) * (amp / 12))

const SUMMARY = {
  period: { from: '2026-11-01', to: '2026-11-30', granularity: 'week' },
  kpis: {
    netEarnings: { value: 14862.4, previous: 13410.2 },
    platformFees: { value: 3714.6, previous: 3390.1, byPlatform: { bolt: 1980.3, uber: 1734.3 } },
    onlineHours: { value: 186.5, previous: 174 },
    rideKm: { value: 4120.8, previous: 3980.2 },
    netPerHour: { value: 79.7, previous: 77.1 },
    netPerKm: { value: 3.61, previous: 3.37 },
  },
  taxReserve: {
    scope: 'period',
    total: 2310.4,
    components: [
      { key: 'cass', label: 'CASS', amount: 1081.2, rate: 0.1, basis: 10812, note: null },
      { key: 'income', label: 'Impozit pe venit', amount: 972.5, rate: 0.1, basis: 9725, note: null },
      { key: 'vat', label: 'TVA intracomunitar', amount: 256.7, rate: 0.21, basis: 1222.4, note: null },
    ],
    fiscalMonth: { month: '2026-11', total: 2310.4 },
  },
  realProfit: { netEarnings: 14862.4, deductibleExpenses: 3120.5, estimatedTaxes: 2310.4, annualTaxes: 2084.4, monthlyTaxes: 226, monthlyTaxesReal: true, value: 9431.5, retentionRatio: 0.63, expensesAwaitingReview: 420 },
  platformSplit: [
    { platform: 'bolt', net: 8120.4, fees: 1980.3, cash: 2210, card: 5910.4, rides: 412 },
    { platform: 'uber', net: 6742, fees: 1734.3, cash: 1120, card: 5622, rides: 301 },
  ],
  series: {
    netEarnings: ['S44', 'S45', 'S46', 'S47', 'S48'].map((label, i) => ({
      bucket: `2026-W${44 + i}`, label, bolt: wave(i, 1800, 300), uber: wave(i + 3, 1500, 260), total: 0, rides: 140 + i * 6,
    })).map((p) => ({ ...p, total: p.bolt + p.uber })),
    feesAndTaxes: ['S44', 'S45', 'S46', 'S47', 'S48'].map((label, i) => ({
      bucket: `2026-W${44 + i}`, label, boltFee: wave(i, 420, 60), uberFee: wave(i + 2, 360, 50), vatIntracom: wave(i, 55, 10), boltNonResident: wave(i, 20, 4),
    })),
    realProfit: ['S44', 'S45', 'S46', 'S47', 'S48'].map((label, i) => {
      const net = wave(i, 3300, 400)
      const exp = wave(i + 1, 650, 120)
      const tax = wave(i + 2, 480, 60)
      return { bucket: `2026-W${44 + i}`, label, netEarnings: net, deductibleExpenses: exp, estimatedTaxes: tax, annualTaxes: tax - 45, monthlyTaxes: 45, monthlyTaxesReal: false, value: net - exp - tax }
    }),
  },
  sources: {
    bolt: { configured: true, connected: true, lastSyncAt: '2026-12-05T07:12:00Z', errorMessage: null, onboardingPending: false, used: true },
    uber: { connected: true, lastReportAt: '2026-12-01T09:00:00Z', detectedRange: '01.11 – 30.11.2026', onboardingPending: false, used: true },
  },
  uberIsMonthlyAggregate: false,
  taxProfile: { taxYear: 2026, status: 'COMPLETED', estimatesLocked: false },
}

/** Un an cu de toate: declarații confirmate, depuse și în pregătire, o lună din rapoarte, una fără nimic real, luna curentă. */
const declared = (amount: number, state: string) => ({ amount, source: 'DECLARATION', state })
const other = (amount: number | null, source: string) => ({ amount, source, state: null })
export const MONTHLY_TAXES = {
  months: [
    { month: 6, vat: declared(251, 'CONFIRMED_BY_ANAF'), nonResidentTax: declared(54, 'CONFIRMED_BY_ANAF') },
    { month: 7, vat: other(248.31, 'ESTIMATE'), nonResidentTax: other(52.4, 'ESTIMATE') },
    { month: 8, vat: declared(302, 'CONFIRMED_BY_ANAF'), nonResidentTax: declared(66, 'WITH_ACCOUNTANT') },
    { month: 9, vat: declared(284, 'SUBMITTED'), nonResidentTax: declared(61, 'SUBMITTED') },
    { month: 10, vat: other(291, 'REPORT'), nonResidentTax: other(63, 'REPORT') },
    { month: 11, vat: declared(187, 'SUBMITTED'), nonResidentTax: declared(39, 'IN_PREPARATION') },
    { month: 12, vat: other(41.58, 'ESTIMATE'), nonResidentTax: other(8.12, 'ESTIMATE') },
  ],
  vat: { amount: 1604.89, estimated: 289.89 },
  nonResidentTax: { amount: 343.52, estimated: 60.52 },
}

const PLACES = ['Piața Victoriei', 'Aeroport Otopeni', 'Gara de Nord', 'Pipera', 'Unirii', 'Herăstrău', 'Militari', 'Titan', 'Băneasa', 'Floreasca']
const RIDES = Array.from({ length: 24 }, (_, i) => ({
  id: `ride-${i}`,
  platform: i % 3 === 0 ? 'uber' : 'bolt',
  startedAtUtc: new Date(Date.UTC(2026, 10, 30 - Math.floor(i / 3), 18 - (i % 3) * 3, (i * 13) % 60)).toISOString(),
  category: i % 4 === 0 ? 'Comfort' : 'Standard',
  pickup: PLACES[i % PLACES.length],
  dropoff: PLACES[(i * 3 + 2) % PLACES.length],
  distanceKm: Math.round((4 + ((i * 7) % 19)) * 10) / 10,
  durationMin: 9 + ((i * 5) % 31),
  paymentType: i % 4 === 1 ? 'cash' : 'card',
  net: Math.round((18 + ((i * 11) % 47)) * 100) / 100,
}))

/* ── Restul paginilor: o lună plauzibilă pentru fiecare ─────────────────── */

const asset = (name: string) => fileURLToPath(new URL(`../../../src/assets/cars/${name}`, import.meta.url))

const TRANSACTIONS = {
  attentionCount: 3,
  incomeAttentionCount: 1,
  proposals: [],
  rows: [
    { id: 't1', date: '2026-12-04', amount: 2140.55, title: 'Bolt Operations OÜ', detail: 'Plată săptămânală 24–30 nov', paymentMethod: 'BANK', state: 'PAYOUT_RECONCILED', ledgerEntryId: null },
    { id: 't2', date: '2026-12-04', amount: -312.4, title: 'OMV Petrom', detail: 'Carburant', paymentMethod: 'BANK', state: 'DOCUMENT_MISSING', ledgerEntryId: 'le-2' },
    { id: 't3', date: '2026-12-03', amount: 1876.2, title: 'Uber BV', detail: 'Plată săptămânală', paymentMethod: 'BANK', state: 'PAYOUT_RECONCILED', ledgerEntryId: null },
    { id: 't4', date: '2026-12-03', amount: -89.99, title: 'Orange România', detail: 'Abonament telefon', paymentMethod: 'BANK', state: 'INVOICE_FOUND', ledgerEntryId: 'le-4' },
    { id: 't5', date: '2026-12-02', amount: -1200, title: 'Transfer către cont personal', detail: null, paymentMethod: 'BANK', state: 'TRANSFER', ledgerEntryId: null },
    { id: 't6', date: '2026-12-02', amount: -54.5, title: 'Spălătorie Auto Militari', detail: null, paymentMethod: 'CASH', state: 'DOCUMENT_ATTACHED', ledgerEntryId: 'le-6' },
    { id: 't7', date: '2026-12-01', amount: 450, title: 'Încasare necunoscută', detail: 'POPESCU ION', paymentMethod: 'BANK', state: 'NEEDS_REVIEW', ledgerEntryId: null },
    { id: 't8', date: '2026-12-01', amount: -1620, title: 'ANAF', detail: 'CASS trimestrul IV', paymentMethod: 'BANK', state: 'TAX', ledgerEntryId: null },
    { id: 't9', date: '2026-11-30', amount: -265.3, title: 'MOL România', detail: 'Carburant', paymentMethod: 'BANK', state: 'DOCUMENT_MISSING', ledgerEntryId: 'le-9' },
  ],
}

const expense = (id: string, date: string, supplier: string, category: string, item: string, amount: number, extra: Record<string, unknown> = {}) => ({
  id, documentId: `doc-${id}`, userId: 'user-1', pfaRegistrationId: 'pfa-1', catalogCategory: category, itemName: item, deductibleLabel: 'Integral',
  amountRon: amount, year: 2026, month: Number(date.slice(5, 7)), documentStatus: 'Verified', originalFileName: `${id}.pdf`, fileSize: 120_000,
  uploadedAtUtc: `${date}T10:00:00Z`, createdAtUtc: `${date}T10:00:00Z`, createdByUserId: 'user-1', expenseDate: date, supplierName: supplier,
  vatAmount: Math.round(amount * 0.19 * 100) / 100, currency: 'RON', documentTypeLabel: 'Bon fiscal', source: 'Ocr', status: 'Confirmed',
  deductibleAmount: amount, paymentMethod: 'Card', paymentDate: date, ...extra,
})
const EXPENSES = [
  expense('e1', '2026-12-04', 'OMV Petrom', 'Combustibil', 'Motorină', 312.4),
  expense('e2', '2026-12-03', 'Orange România', 'Telefonie', 'Abonament', 89.99, { documentTypeLabel: 'Factură' }),
  expense('e3', '2026-12-02', 'Spălătorie Auto Militari', 'Întreținere', 'Spălare', 54.5, { paymentMethod: 'Numerar' }),
  expense('e4', '2026-12-01', 'Euroins', 'Asigurări', 'RCA', 1450, { documentTypeLabel: 'Poliță', documentStatus: 'Pending' }),
  expense('e5', '2026-11-30', 'MOL România', 'Combustibil', 'Motorină', 265.3, { status: 'Draft', paymentMethod: null }),
  expense('e6', '2026-11-27', 'Dedeman', 'Întreținere', 'Ștergătoare', 74, { documentStatus: 'Rejected', rejectionReason: 'Bon ilizibil' }),
]

const SPV = {
  lastSyncAtUtc: '2026-12-05T07:40:00Z',
  requests: [],
  messages: [
    { id: 's1', type: 'RECIPISA', createdAtUtc: '2026-12-03T09:12:00Z', details: 'Recipisă D100 pentru noiembrie 2026, depusă cu succes.', note: null, status: 'PROCESSED', hasDocument: true, read: false },
    { id: 's2', type: 'NOTIFICARE', createdAtUtc: '2026-11-28T14:02:00Z', details: 'Decizie de impunere anuală 2025 emisă.', note: 'Verificat de contabil, nu e nimic de plată.', status: 'PROCESSED', hasDocument: true, read: true },
    { id: 's3', type: 'SOMATIE', createdAtUtc: '2026-11-20T08:00:00Z', details: 'Notificare privind obligații restante: 214 lei CASS.', note: null, status: 'NEEDS_ATTENTION', hasDocument: true, read: false },
    { id: 's4', type: 'RECIPISA', createdAtUtc: '2026-11-04T10:30:00Z', details: 'Recipisă D100 pentru octombrie 2026.', note: null, status: 'PROCESSED', hasDocument: true, read: true },
  ],
}

const ride = (n: number, day: number, platform: 'BOLT' | 'UBER', customer: string, amount: number) => ({
  id: `r${n}`, kind: 'SENT', isRideInvoice: true, ridePlatform: platform, invoiceNumber: `${platform === 'BOLT' ? 'BLT' : 'UBR'}-${2026}${String(1000 + n)}`,
  supplierName: 'POPESCU ANDREI PFA', customerName: customer, createdAtUtc: `2026-${day > 30 ? '11' : '12'}-${String(day > 30 ? day - 30 : day).padStart(2, '0')}T18:20:00Z`,
  issueDate: null, totalAmount: amount, prepaidAmount: amount, currency: 'RON', paymentStatus: 'PAID', downloaded: true,
})
const EFACTURA = {
  link: { status: 'ACTIVE', lastSyncAtUtc: '2026-12-05T07:40:00Z' },
  messages: [
    { id: 'i1', kind: 'RECEIVED', invoiceNumber: 'OMV-88213', supplierName: 'OMV Petrom Marketing SRL', customerName: 'POPESCU ANDREI PFA', createdAtUtc: '2026-12-04T11:00:00Z', totalAmount: 312.4, currency: 'RON', paymentStatus: 'PAID', downloaded: true },
    { id: 'i2', kind: 'RECEIVED', invoiceNumber: 'ORG-551920', supplierName: 'Orange România SA', customerName: 'POPESCU ANDREI PFA', createdAtUtc: '2026-12-03T08:00:00Z', totalAmount: 89.99, currency: 'RON', paymentStatus: 'UNPAID', downloaded: true },
    { id: 'i3', kind: 'RECEIVED', invoiceNumber: 'EUR-20931', supplierName: 'Euroins România', customerName: 'POPESCU ANDREI PFA', createdAtUtc: '2026-12-01T09:00:00Z', totalAmount: 1450, currency: 'RON', paymentStatus: 'PAID', downloaded: true },
    { id: 'i4', kind: 'ERROR', invoiceNumber: null, supplierName: null, customerName: null, createdAtUtc: '2026-11-29T09:00:00Z', totalAmount: null, currency: 'RON', downloaded: false, details: 'Factură respinsă la validare: CIF cumpărător lipsă.' },
    ride(1, 4, 'BOLT', 'Maria Ionescu', 38.5), ride(2, 4, 'UBER', 'Radu Stan', 52.1), ride(3, 3, 'BOLT', 'Elena Dobre', 24.9),
    ride(4, 3, 'BOLT', 'Tudor Matei', 61.3), ride(5, 2, 'UBER', 'Ioana Pop', 33.8), ride(6, 1, 'BOLT', 'Vlad Georgescu', 45.2),
    ride(7, 58, 'UBER', 'Andreea Radu', 29.9), ride(8, 57, 'BOLT', 'Mihai Constantin', 71.4), ride(9, 56, 'BOLT', 'Cristina Neagu', 18.6),
  ],
}

const OBLIGATIONS = [
  { id: 'o1', type: 'D100', typeLabel: 'Impozit pe venit (D100)', periodYear: 2026, periodMonth: 11, periodLabel: 'Noiembrie 2026', amountDue: 412, dueDate: '2026-12-25', status: 'DePlata', statusLabel: 'De plată', isOverdue: false, daysUntilDue: 20, documentId: 'od1', note: null, updatedAtUtc: '2026-12-03T10:00:00Z' },
  { id: 'o2', type: 'TvaIntracomunitar', typeLabel: 'TVA intracomunitar (D301)', periodYear: 2026, periodMonth: 11, periodLabel: 'Noiembrie 2026', amountDue: 352.8, dueDate: '2026-12-25', status: 'DePlata', statusLabel: 'De plată', isOverdue: false, daysUntilDue: 20, documentId: null, note: null, updatedAtUtc: '2026-12-03T10:00:00Z' },
  { id: 'o3', type: 'D100', typeLabel: 'Impozit pe venit (D100)', periodYear: 2026, periodMonth: 10, periodLabel: 'Octombrie 2026', amountDue: 398, dueDate: '2026-11-25', status: 'Platita', statusLabel: 'Plătită', isOverdue: false, daysUntilDue: null, documentId: 'od3', note: null, updatedAtUtc: '2026-11-20T10:00:00Z' },
]
const DECLARATIONS = [
  { declarationId: 'd1', type: 'D212', period: '2025-12', amount: 18420, dueDate: '2026-05-25', state: 'CONFIRMED_BY_ANAF', pdfDocumentId: 'p1', receiptDocumentId: 'rc1' },
  { declarationId: 'd2', type: 'D100', period: '2026-11', amount: 412, dueDate: '2026-12-25', state: 'SUBMITTED', pdfDocumentId: 'p2', receiptDocumentId: null },
]

const doc = (key: string, label: string, status: string, extra: Record<string, unknown> = {}) => ({
  key, label, hasIssueDate: true, hasExpiryDate: true, isOptional: false, status, documentId: status === 'Lipsa' ? null : `doc-${key}`,
  originalFileName: status === 'Lipsa' ? null : `${key}.pdf`, contentType: 'application/pdf', uploadedAtUtc: '2026-06-01T10:00:00Z',
  issuedOn: status === 'Lipsa' ? null : '2026-01-14', expiresOn: status === 'Lipsa' ? null : '2027-01-14', daysUntilExpiry: null, ...extra,
})
const DOCS: Record<string, unknown[]> = {
  personal: [doc('ci', 'Carte de identitate', 'Valid', { expiresOn: '2031-04-02' }), doc('permis', 'Permis de conducere', 'Valid', { expiresOn: '2034-09-12' }), doc('cazier', 'Cazier judiciar', 'ExpiraCurand', { expiresOn: '2026-12-28', daysUntilExpiry: 23 }), doc('aviz', 'Aviz medical', 'Valid')],
  pfa: [doc('crc', 'Certificat de înregistrare', 'Valid', { hasExpiryDate: false, expiresOn: null }), doc('cif', 'Certificat constatator', 'InVerificare', { hasExpiryDate: false, expiresOn: null }), doc('sediu', 'Contract sediu', 'Valid')],
  vehicle: [doc('talon', 'Talon', 'Valid', { hasExpiryDate: false, expiresOn: null }), doc('rca', 'RCA', 'ExpiraCurand', { expiresOn: '2026-12-14', daysUntilExpiry: 9 }), doc('itp', 'ITP', 'Valid', { expiresOn: '2027-08-20' }), doc('casco', 'CASCO', 'Lipsa', { isOptional: true })],
  transport: [doc('atestat', 'Atestat ARR', 'Valid', { expiresOn: '2029-03-01' }), doc('copie', 'Copie conformă', 'Lipsa')],
}

const CASH_REGISTER = {
  active: true,
  today: '2026-12-05',
  reports: [
    { id: 'z1', date: '2026-12-04', number: '412', cash: 386.5, file: { id: 'f1', name: 'z412.jpg' }, state: 'REGISTERED', canEdit: true },
    { id: 'z2', date: '2026-12-03', number: '411', cash: 241, file: { id: 'f2', name: 'z411.jpg' }, state: 'REGISTERED', canEdit: true },
    { id: 'z3', date: '2026-12-02', number: '410', cash: 0, file: null, state: 'ZERO', canEdit: true },
    { id: 'z4', date: '2026-12-01', number: '409', cash: 318.2, file: { id: 'f4', name: 'z409.jpg' }, state: 'IN_REVIEW', canEdit: true },
  ],
  months: [
    { period: '2026-11', cash: 7420.6, state: 'CONFIRMED', files: [{ id: 'mf1', name: 'MF-noiembrie.pdf' }] },
    { period: '2026-10', cash: 6980.1, state: 'CONFIRMED', files: [{ id: 'mf2', name: 'MF-octombrie.pdf' }] },
  ],
}

const car = (id: string, brand: string, model: string, year: number, engine: string, price: number, image: string, extra: Record<string, unknown> = {}) => ({
  id, slug: `${brand}-${model}-${year}-${id}`.toLowerCase().replace(/\s+/g, '-'), brand, model, year, engine, transmission: 'Automată', location: 'București',
  pricePerWeek: price, discountActive: false, garantie: 1000, offerType: 'Weekly', status: 'Available', uberCategories: ['UberX'], boltCategories: ['Bolt'],
  badges: ['Revizie inclusă', 'RCA inclus'], description: 'Mașină îngrijită, revizii la zi, gata de lucru pe Uber și Bolt.', active: true, listingStatus: 'Published',
  listingSource: 'Company', approvalStatus: 'Approved', paymentStatus: 'Paid', postedByAdmin: true,
  details: { zone: 'Militari', latitude: null, longitude: null, showExactLocation: false, useCompanyContacts: true, color: 'Alb', seats: 5, minimumPeriod: '4 săptămâni', conditions: null, availableFromUtc: null, plateNumber: null, vin: null, mileage: 48200, firstRegistrationAtUtc: null },
  images: [{ id: `${id}-img`, imageUrl: `/uploads/cars/${image}`, displayOrder: 0 }], createdAtUtc: '2026-10-01T10:00:00Z', stats: { views: 120, uniqueViews: 90, clicks: 12, leads: 3 }, ...extra,
})
const CARS = [
  car('c1', 'Toyota', 'Corolla Hybrid', 2023, 'Hybrid', 1150, 'toyota_corolla.png'),
  car('c2', 'Dacia', 'Logan', 2022, 'GPL', 690, 'dacia_logan.png', { transmission: 'Manuală', oldPrice: 790, discountActive: true }),
  car('c3', 'Toyota', 'Corolla', 2021, 'Hybrid', 990, 'toyota_corolla.png', { status: 'ComingSoon', location: 'Cluj-Napoca' }),
  car('c4', 'Dacia', 'Logan', 2023, 'Benzină', 740, 'dacia_logan.png', { boltCategories: [], offerType: 'Stay' }),
]

export async function mockPfaPages(page: Page) {
  await page.route(`${API}/pfa/ledger/transactions*`, (route) => json(route, TRANSACTIONS))
  await page.route(`${API}/pfa-registrations/*/deductible-expenses*`, (route) => json(route, EXPENSES))
  await page.route(`${API}/pfa/accounting/spv`, (route) => json(route, SPV))
  await page.route(`${API}/pfa/accounting/efactura`, (route) => json(route, EFACTURA))
  await page.route(`${API}/tax-obligations*`, (route) => json(route, OBLIGATIONS))
  await page.route(`${API}/pfa/declarations*`, (route) => json(route, DECLARATIONS))
  await page.route(`${API}/documents/overview*`, (route) => {
    const group = new URL(route.request().url()).searchParams.get('group') ?? 'personal'
    return json(route, { group, items: DOCS[group] ?? [] })
  })
  await page.route(`${API}/pfa/cash-register`, (route) => json(route, CASH_REGISTER))
  await page.route(`${API}/cars`, (route) => json(route, CARS))
  await page.route(`${API}/cars?*`, (route) => json(route, CARS))
  await page.route(`${API}/cars/by-slug/*`, (route) => json(route, CARS[0]))
  await page.route(`${API}/uploads/cars/*`, (route) => route.fulfill({ path: asset(new URL(route.request().url()).pathname.split('/').pop()!) }))
  await page.route(`${API}/referrals/me`, (route) =>
    json(route, {
      code: 'ANDREI24', link: 'https://ridelance.ro/r/ANDREI24',
      referrals: [
        { email: 'mihai.c@example.test', name: 'Mihai Constantin', invitedAtUtc: '2026-10-02T10:00:00Z', joinedAtUtc: '2026-10-05T10:00:00Z', accepted: true, stage: 'Active' },
        { email: 'ioana.p@example.test', name: 'Ioana Pop', invitedAtUtc: '2026-11-12T10:00:00Z', joinedAtUtc: '2026-11-14T10:00:00Z', accepted: true, stage: 'Onboarding' },
        { email: 'radu.stan@example.test', name: null, invitedAtUtc: '2026-12-01T10:00:00Z', joinedAtUtc: null, accepted: false, stage: 'Invited' },
      ],
    }),
  )
  await page.route(`${API}/payments/history*`, (route) =>
    json(route, [
      { id: 'p1', paymentType: 'Subscription', status: 'Succeeded', amountBani: 34900, description: 'PFA Full · lunar', stripePaymentId: 'pi_1', createdAtUtc: '2026-11-05T10:00:00Z' },
      { id: 'p2', paymentType: 'Subscription', status: 'Succeeded', amountBani: 34900, description: 'PFA Full · lunar', stripePaymentId: 'pi_2', createdAtUtc: '2026-10-05T10:00:00Z' },
      { id: 'p3', paymentType: 'Subscription', status: 'Failed', amountBani: 34900, description: 'PFA Full · lunar', stripePaymentId: null, createdAtUtc: '2026-09-05T10:00:00Z', failureReason: 'Fonduri insuficiente' },
    ]),
  )
  await page.route(`${API}/bolt/integration`, (route) =>
    json(route, { id: 'b1', clientIdMasked: '4wEs…ME', companyId: 88213, companyName: 'POPESCU ANDREI PFA', isConnected: true, errorMessage: null, lastFetchedAtUtc: '2026-12-05T06:00:00Z' }),
  )
  await page.route(`${API}/bank/institutions`, (route) =>
    json(route, ['BCR', 'Banca Transilvania', 'BRD', 'ING Bank', 'Raiffeisen Bank', 'CEC Bank', 'UniCredit', 'Revolut'].map((name) => ({ id: name, name, logo: null, requiresPsuId: false, requiresPsuIdType: false, requiresIban: false }))),
  )
  await page.route(`${API}/chat/support-room`, (route) => json(route, { roomId: 'room-1', agentName: 'Diana' }))
  await page.route(`${API}/chat/rooms/room-1/messages*`, (route) =>
    json(route, {
      totalCount: 4,
      messages: [
        { id: 'm1', senderId: 'user-1', senderName: 'Andrei Popescu', content: 'Bună! Am încărcat RCA-ul nou, îl puteți verifica?', sentAtUtc: '2026-12-04T09:12:00Z', isRead: true },
        { id: 'm2', senderId: 'agent', senderName: 'Diana', senderRole: 'Admin', content: 'Bună, Andrei! L-am văzut, e în regulă. Îl validăm azi.', sentAtUtc: '2026-12-04T09:20:00Z', isRead: true },
        { id: 'm3', senderId: 'agent', senderName: 'Diana', senderRole: 'Admin', content: 'Gata, e validat.', sentAtUtc: '2026-12-04T11:02:00Z', isRead: true },
        { id: 'm4', senderId: 'user-1', senderName: 'Andrei Popescu', content: 'Mulțumesc!', sentAtUtc: '2026-12-04T11:05:00Z', isRead: true },
      ],
    }),
  )
}

export async function mockPfaSession(page: Page, opts: { plan?: 'PfaFull' | 'PfaAlone' } = {}) {
  const plan = opts.plan ?? 'PfaFull'

  // Prinsa generală întâi — Playwright verifică rutele în ordine inversă.
  await page.route(`${API}/**`, (route) => json(route, []))

  await page.route(`${API}/users/refresh-token`, (route) => json(route, { accessToken: 'test-token', role: 'Client', userId: 'user-1' }))
  await page.route(`${API}/users/profile`, (route) =>
    json(route, { id: 'user-1', firstName: 'Andrei', lastName: 'Popescu', email: 'andrei.popescu@example.test', phoneNumber: '0722456190', role: 'Client', isPhoneVerified: true, twoFactorEnabled: false }),
  )
  await page.route(`${API}/users/dashboard-summary`, (route) =>
    json(route, { pfaStatus: 'Approved', pfaRegistrationId: 'pfa-1', pfaCui: '48213377', pfaCertificatId: 'cert-1', fiscalSettings: { platformAccounts: [{ id: 'bolt', pfaRegistrationId: 'pfa-1', provider: 'Bolt', kind: 'Driver', email: 'flota@ridelance.ro', phone: '0730000000', fullName: 'RIDElance Fleet', status: 'Configured', configuredAtUtc: '2026-03-01T10:00:00Z', updatedAtUtc: null, driverEmail: 'andrei.popescu@example.test', driverPhone: '0722456190', driverFullName: 'Andrei Popescu' }, { id: 'uber', pfaRegistrationId: 'pfa-1', provider: 'Uber', kind: 'Driver', email: 'flota@ridelance.ro', phone: '0730000000', fullName: 'RIDElance Fleet', status: 'Configured', configuredAtUtc: '2026-03-01T10:00:00Z', updatedAtUtc: null, driverEmail: 'andrei.popescu@example.test', driverPhone: '0722456190', driverFullName: 'Andrei Popescu' }] } }),
  )
  await page.route(`${API}/payments/subscription`, (route) =>
    json(route, {
      pfaStatus: 'Approved', onboardingSectionsValidated: true, status: 'Active', dashboardAccessGranted: true, plan,
      planName: plan === 'PfaFull' ? 'PFA Full' : 'PFAlone', currentPeriodEnd: '2026-12-31T00:00:00Z', includesOpenBanking: true,
    }),
  )
  await page.route(`${API}/pfa/dashboard/summary*`, (route) => json(route, SUMMARY))
  await page.route(`${API}/pfa/dashboard/rides*`, (route) => json(route, { items: RIDES, page: 1, pageSize: 20, total: 713, uberRidesAvailable: true }))
  await page.route(`${API}/notifications/preferences`, (route) =>
    json(route, {
      items: [
        { category: 'DocumentExpiry', label: 'Documente care expiră', group: 'operational', enabled: true },
        { category: 'TaxDeadlines', label: 'Termene fiscale', group: 'operational', enabled: true },
        { category: 'OffersAndBenefits', label: 'Oferte și beneficii', group: 'commercial', enabled: false },
      ],
    }),
  )

  await page.route(`${API}/pfa/me/estimated-taxes/*`, (route) =>
    json(route, {
      taxYear: 2026, locked: false, profileStatus: 'COMPLETED', status: 'ESTIMATED', stale: false,
      reserve: { status: 'ESTIMATED', total: 21840, weekly: 412.5, annualEstimated: 24310, missing: [], reasonCode: null, existingReserve: null, existingReserveAssumedZero: true, recordedTaxPayments: 3200 },
      components: [
        { component: 'CASS', status: 'ESTIMATED', amount: 9720, reasonCode: null, missingInputs: [], breakdown: null },
        { component: 'CAS', status: 'ESTIMATED', amount: 4860, reasonCode: null, missingInputs: [], breakdown: null },
        { component: 'INCOME_TAX', status: 'ESTIMATED', amount: 5180, reasonCode: null, missingInputs: [], breakdown: null },
        { component: 'PLATFORM_TAXES', status: 'ESTIMATED', amount: 2080, reasonCode: null, missingInputs: [], breakdown: null },
        { component: 'NON_RESIDENT_TAX', status: 'ESTIMATED', amount: 467, reasonCode: null, missingInputs: [], breakdown: null },
      ],
      warnings: [],
      toDate: { income: 168420, expenses: 71220, net: 97200, cas: 4860, cass: 9720, incomeTax: 4740, vat: 1604.89, total: 21268.41, cassMinimumBase: null, nonResidentTax: 343.52 },
      fullYear: { income: 183700, expenses: 77680, net: 106020, cas: 4860, cass: 10602, incomeTax: 5180, vat: 2160, total: 23269, cassMinimumBase: null, nonResidentTax: 467 },
      monthly: MONTHLY_TAXES,
      thresholds: { incomeYtd: 168420, netAnnualEstimated: 106020, vatThreshold: 395000, cas12: 48600, cas24: 97200 },
    }),
  )
  await page.route(`${API}/pfa/me/fiscal-profiles/*`, (route) =>
    json(route, { taxYear: 2026, status: 'COMPLETED', revision: 3, answers: { pensioner: 'no', student: 'no', employedFullTime: 'no' }, firstPromptShownAtUtc: '2026-01-10T10:00:00Z' }),
  )
  await page.route(`${API}/bank/connection`, (route) => json(route, null))
  await page.route(`${API}/documents/overview*`, (route) => json(route, { group: 'Personal', items: [] }))
  await page.route(`${API}/pfa/accounting/efactura`, (route) => json(route, { link: null, messages: [] }))
  await page.route(`${API}/chat/**`, (route) => json(route, { roomId: null, messages: [], page: 1, pageSize: 50, total: 0 }))
  await page.route(`${API}/notifications`, (route) =>
    json(route, [
      { id: 'n1', text: 'RCA-ul expiră pe 14.12.2026. Încarcă polița nouă.', type: 'DocumentExpiry', isRead: false, createdAtUtc: '2026-12-04T08:00:00Z' },
      { id: 'n2', text: 'Declarația D212 pentru 2025 a fost depusă.', type: 'Declaration', isRead: false, createdAtUtc: '2026-12-02T10:00:00Z' },
    ]),
  )
  await mockPfaPages(page)
}
