import { expect, test, type Page } from '@playwright/test'
import { clientProfileUrl, mockAccountingClient } from './fixtures/accountingClient'

/** Protocolul: nota justificativă se leagă de bonul ei, iar cheltuiala arată cât intră în REF din plafonul de 2%. */
const PFA = '11111111-1111-1111-1111-111111111111'
const API = `**/accounting/pfas/${PFA}`
const RECEIPT = { documentId: 'document-bon', date: '2026-09-14', supplier: 'CASA EXEMPLU SRL', amount: 253, fileName: 'bon.jpg', ledgerEntryId: null }
const CATEGORIES = [
  { category: 'FUEL', label: 'Combustibil', percent: 50, annualLimit: false },
  { category: 'PROTOCOL', label: 'Protocol', percent: 100, annualLimit: true },
]

const sheet = (id: string, over: Record<string, unknown> = {}) => ({
  id, documentId: `document-${id}`, pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'Nedefinit', itemName: `${id}.jpg`, deductibleLabel: 'De clasificat', amountRon: null,
  year: 2026, month: 9, documentStatus: 'Pending', originalFileName: `${id}.jpg`, expenseDate: null, supplierName: null, vatAmount: null, documentTypeLabel: null, status: 'Draft', ledgerEntryId: null,
  reading: { date: '2026-09-14', supplier: 'CASA EXEMPLU SRL', amount: 253, number: '9' }, duplicate: null, isNote: false, annexOfDocumentId: null, receipts: null, noteDocumentId: null, ...over,
})
const suggestion = (over: Record<string, unknown> = {}) => ({
  supplierName: 'CASA EXEMPLU SRL', date: '2026-09-14', total: 253, vat: 27.16, documentType: 'Bon fiscal', category: 'PROTOCOL', number: '9', personalAmount: 0, currency: 'RON', ready: true,
  categories: CATEGORIES, payments: [], ledgerEntryId: null, paymentMethod: null, paymentDate: null, duplicate: null, isNote: false, receipts: null, annexOfDocumentId: null, noteDocumentId: null, ...over,
})
const entry = (id: string, over: Record<string, unknown> = {}) => ({
  id, pfaId: PFA, date: '2026-09-14', documentLabel: '9', sourceDocumentId: `document-${id}`, source: 'BANK', externalId: null, counterparty: 'CASA EXEMPLU SRL', description: 'Protocol',
  transactionType: 'EXPENSE', paymentMethod: 'BANK', amount: -253, currency: 'RON', category: 'PROTOCOL', vehicleRelated: false, deductibilityType: 'ANNUAL_LIMIT', deductiblePercent: 100,
  deductibleAmount: 253, refDeductibleAmount: 140, deductibilityRule: null, status: 'VERIFIED', reconciliationStatus: 'MATCHED', accountingPeriod: '2026-09', closedPeriodFlag: false, rowVersion: '1',
  settlementGroupId: null, eFacturaMessageId: null, documentDate: '2026-09-14', personalAmount: 0, exception: null, noteDocumentId: null, ...over,
})

async function setup(page: Page, role: 'Contabil' | 'Client' = 'Contabil') {
  const linked: unknown[] = []
  await page.route('http://localhost:5000/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-09' })
  await page.route(`${API}/ledger?*`, (route) => {
    const items = route.request().url().includes('view=LINKED') ? [entry('platit', { noteDocumentId: 'document-nota-veche' }), entry('fara-nota')] : []
    return route.fulfill({ json: { items, page: 1, pageSize: 25, total: items.length } })
  })
  const endpoint = `**/pfa-registrations/${PFA}/deductible-expenses`
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: linked.length
        ? [sheet('bon', { noteDocumentId: 'document-nota' }), sheet('nota', { isNote: true, annexOfDocumentId: 'document-bon' })]
        : [sheet('bon'), sheet('nota', { isNote: true, receipts: [RECEIPT] })],
    }),
  )
  await page.route(`${endpoint}/bon/suggestion*`, (route) => route.fulfill({ json: suggestion({ noteDocumentId: linked.length ? 'document-nota' : null }) }))
  await page.route(`${endpoint}/nota/suggestion*`, (route) => route.fulfill({ json: suggestion({ isNote: true, documentType: 'Notă justificativă', receipts: [RECEIPT] }) }))
  await page.route(`${endpoint}/nota/receipt`, (route) => {
    linked.push(route.request().postDataJSON())
    return route.fulfill({ status: 204 })
  })
  return linked
}

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)

test('De rezolvat: nota se leagă de bonul propus, iar bonul rămâne singur în listă', async ({ page }, info) => {
  const linked = await setup(page)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-09`)
  await page.getByRole('button', { name: 'De rezolvat (2)' }).click({ timeout: 60_000 })
  const note = page.getByRole('listitem').filter({ hasText: 'Notă justificativă' })
  await expect(note).toHaveCount(1)
  await expect(page.getByText('Posibil duplicat')).toHaveCount(0)
  await note.getByRole('button', { name: 'Leagă de bon: 14.09.2026 · 253,00 lei · CASA EXEMPLU SRL' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `test-results/protocol-list-${info.project.name}.png` })
  expect(await fits(page)).toBe(true)

  // Fișa notei nu cere o plată.
  await note.getByRole('button', { name: 'Verifică' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: 'Leagă de bon' })).toBeVisible()
  await expect(dialog.getByLabel('Cum a fost plătită?')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Aprobă cheltuiala și plata' })).toHaveCount(0)
  await page.screenshot({ path: `test-results/protocol-note-${info.project.name}.png` })
  await dialog.getByRole('button', { name: 'Nu e notă, e bon sau factură' }).click()
  await expect(dialog.getByRole('combobox', { name: 'Cum a fost plătită?' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Închide' }).first().click()

  await note.getByRole('button', { name: /Leagă de bon/ }).click()
  await expect(page.getByRole('button', { name: 'De rezolvat (1)' })).toBeVisible()
  expect(linked).toEqual([{ receiptDocumentId: 'document-bon' }])
  await expect(page.getByRole('listitem').filter({ hasText: 'cu notă justificativă' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Asociază', exact: true }).click()
  await expect(page.getByRole('dialog').getByText('Deductibil max. 2% pe an')).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Deschide nota justificativă' })).toBeVisible()
  await expect(page.getByRole('dialog').getByText('Lipsește nota justificativă')).toHaveCount(0)
  await page.screenshot({ path: `test-results/protocol-receipt-${info.project.name}.png` })
})

test('Asociate: suma din REF, nota de deschis și avertizarea când lipsește', async ({ page }, info) => {
  await setup(page)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-09`)
  await page.getByRole('button', { name: 'Asociate', exact: true }).click({ timeout: 60_000 })
  await expect(page.getByText('Max. 2% pe an')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Deschide nota justificativă' })).toHaveCount(1)
  await expect(page.getByText('Lipsește nota justificativă')).toHaveCount(1)
  await page.getByRole('button', { name: 'Arată detaliile' }).first().click()
  await expect(page.getByText('140,00 din 253,00 · max. 2% pe an')).toBeVisible()
  await page.screenshot({ path: `test-results/protocol-linked-${info.project.name}.png` })
  expect(await fits(page)).toBe(true)
})
