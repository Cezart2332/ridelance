import { expect, test, type Page } from '@playwright/test'
import { clientProfileUrl, mockAccountingClient } from './fixtures/accountingClient'

/** „Posibil duplicat”: același bon încărcat de mai multe ori și aceeași plată trecută de două ori în registru. */
const PFA = '11111111-1111-1111-1111-111111111111'
const API = `**/accounting/pfas/${PFA}`
const PAID = { documentId: 'original', eFacturaMessageId: null, ledgerEntryId: 'bank', fileName: 'bon.jpg', date: '2026-09-15', supplier: 'LUKOIL', amount: 150.08 }

const sheet = (id: string, over: Record<string, unknown> = {}) => ({
  id, documentId: `document-${id}`, pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'Nedefinit', itemName: `${id}.jpg`, deductibleLabel: 'De clasificat', amountRon: null,
  year: 2026, month: 9, documentStatus: 'Pending', originalFileName: `${id}.jpg`, expenseDate: null, supplierName: null, vatAmount: null, documentTypeLabel: null, status: 'Draft', ledgerEntryId: null,
  reading: { date: '2026-09-14', supplier: 'S.C. LUKOIL ROMANIA S.R.L.', amount: 150.08, number: '1' }, duplicate: null, ...over,
})
const row = (id: string, document: string, operation: string, bankOut: number, over: Record<string, unknown> = {}) => ({
  ledgerEntryId: id, date: '2026-09-15', document, operation, cashIn: 0, cashOut: 0, bankIn: 0, bankOut, source: { kind: 'DOCUMENT', id: `file-${id}` }, duplicate: null, ...over,
})

async function setup(page: Page) {
  const removed: string[] = []
  const gone = (key: string) => removed.some((url) => url.includes(key))
  await page.route('http://localhost:5000/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-09' })
  await page.route(`${API}/ledger?*`, (route) => route.fulfill({ json: { items: [], page: 1, pageSize: 25, total: 0 } }))
  const endpoint = `**/pfa-registrations/${PFA}/deductible-expenses`
  await page.route(endpoint, (route) => route.fulfill({ json: [...(gone('document-copie') ? [] : [sheet('copie', { duplicate: PAID })]), sheet('unic')] }))
  await page.route(`${endpoint}/copie/suggestion*`, (route) =>
    route.fulfill({
      json: {
        supplierName: 'LUKOIL', date: '2026-09-14', total: 150.08, vat: 26.05, documentType: 'Bon fiscal', category: 'FUEL', number: '1', personalAmount: 0, currency: 'RON', ready: true,
        categories: [{ category: 'FUEL', label: 'Combustibil', percent: 50 }], payments: [], ledgerEntryId: null, paymentMethod: null, paymentDate: null, duplicate: PAID,
      },
    }),
  )
  await page.route('**/remove-duplicate', (route) => {
    removed.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`)
    return route.fulfill({ status: 204 })
  })
  await page.route(`${API}/registers/rjip?*`, (route) => {
    const rows = [row('tires', '8000656037', 'Service auto – TIRES AND PARTS S.R.L.', 1342)]
    if (!gone('ledger-entries/soft')) {
      const other = (id: string, supplier: string) => ({ ...PAID, documentId: `file-${id}`, ledgerEntryId: id, fileName: null, supplier, amount: 1342 })
      rows[0].duplicate = other('soft', 'AUTO SOFT') as never
      rows.push(row('soft', 'FF TAP 893420', 'Service auto – AUTO SOFT', 1342, { duplicate: other('tires', 'TIRES AND PARTS S.R.L.') }))
    }
    rows.push(row('omv', '0280-00024', 'Combustibil – S.C. OMV PETROM MARKETING S.R.L.', 430))
    const bankOut = rows.reduce((sum, item) => sum + item.bankOut, 0)
    return route.fulfill({ json: { pfaId: PFA, from: '2026-01-01', to: '2026-12-31', rows: rows.map((item, index) => ({ ...item, no: index + 1 })), monthTotals: [{ period: '2026-09', cashIn: 0, cashOut: 0, bankIn: 0, bankOut }] } })
  })
  await page.route(`${API}/registers/exceptions?*`, (route) => route.fulfill({ json: { pfaId: PFA, year: 2026, total: 0, groups: [] } }))
  await page.route(`${API}/registers/status?*`, (route) => route.fulfill({ json: { rjipOk: true, rjipExceptions: 0, refStatus: 'CURRENT', refNet: 0, unclassified: 0, inventory: null, assetsInClassification: 0, yearStatus: 'OPEN' } }))
  return removed
}

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)

test('De rezolvat: bonul deja asociat spune ce există și se șterge', async ({ page }, info) => {
  const removed = await setup(page)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-09`)
  await page.getByRole('button', { name: 'De rezolvat (2)' }).click({ timeout: 60_000 })
  const copy = page.getByRole('listitem').filter({ hasText: 'Posibil duplicat' })
  await expect(copy).toHaveCount(1)
  // Suma citită se vede chiar dacă fișa nu e confirmată.
  await expect(copy).toContainText('14.09.2026 · 150,08 lei')
  await expect(copy).toContainText('Posibil duplicat: 15.09.2026 · 150,08 lei · LUKOIL')
  await expect(copy.getByRole('button', { name: 'Respinge' })).toHaveCount(0)
  await expect(page.getByText('sumă necitită')).toHaveCount(0)
  await page.screenshot({ path: `test-results/duplicates-list-${info.project.name}.png` })
  expect(await fits(page)).toBe(true)

  // Fișa spune același lucru, în loc de „nu există o plată”.
  await copy.getByRole('button', { name: 'Asociază', exact: true }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByText('Posibil duplicat')).toBeVisible()
  await form.getByRole('combobox', { name: 'Cum a fost plătită?' }).click()
  await page.getByRole('option', { name: 'Card / transfer bancar din OpenBanking' }).click()
  await expect(form.getByText(/Nu există o plată disponibilă/)).toHaveCount(0)
  await page.screenshot({ path: `test-results/duplicates-form-${info.project.name}.png` })
  await form.getByRole('button', { name: 'Șterge' }).click()

  const confirm = page.getByRole('dialog', { name: 'Ștergi duplicatul?' })
  await expect(confirm.getByRole('button', { name: 'Deschide documentul care rămâne' })).toBeVisible()
  await expect(confirm.getByRole('button', { name: 'Deschide documentul care se șterge' })).toBeVisible()
  await page.screenshot({ path: `test-results/duplicates-confirm-${info.project.name}.png` })
  await confirm.getByRole('button', { name: 'Șterge', exact: true }).click()
  await expect(page.getByRole('button', { name: 'De rezolvat (1)' })).toBeVisible()
  expect(removed).toEqual([`POST /accounting/pfas/${PFA}/documents/document-copie/remove-duplicate`])
})

test('RJIP: plata trecută de două ori se șterge din dreapta rândului', async ({ page }, info) => {
  const removed = await setup(page)
  await page.goto(clientProfileUrl(PFA, 'registre'))
  await expect(page.getByText('Posibil duplicat')).toHaveCount(2, { timeout: 60_000 })
  await expect(page.getByRole('button', { name: 'Șterge duplicatul' })).toHaveCount(2)
  await page.getByRole('row', { name: /AUTO SOFT/ }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `test-results/duplicates-rjip-${info.project.name}.png` })
  expect(await fits(page)).toBe(true)
  await page.getByRole('row', { name: /AUTO SOFT/ }).getByRole('button', { name: 'Șterge duplicatul' }).click()
  const confirm = page.getByRole('dialog', { name: 'Ștergi duplicatul?' })
  await expect(confirm).toContainText('15.09.2026 · 1.342,00 lei · TIRES AND PARTS S.R.L.')
  await confirm.getByRole('button', { name: 'Șterge', exact: true }).click()
  await expect(page.getByText('Posibil duplicat')).toHaveCount(0)
  await expect(page.getByRole('row', { name: /TIRES AND PARTS/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /AUTO SOFT/ })).toHaveCount(0)
  expect(removed).toEqual(['POST /accounting/ledger-entries/soft/remove-duplicate'])
})
