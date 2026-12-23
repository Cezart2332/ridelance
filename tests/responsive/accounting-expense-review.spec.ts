import { test, expect, type Page } from '@playwright/test'
import { mockAccountingClient, clientProfileUrl } from './fixtures/accountingClient'
import { mockPfaPages, mockPfaSession } from './fixtures/pfaSession'

const PFA = '11111111-1111-1111-1111-111111111111'
const endpoint = `**/pfa-registrations/${PFA}/deductible-expenses`

async function setup(page: Page, delayed = false) {
  await page.clock.setFixedTime(new Date('2026-10-05T12:00:00+03:00'))
  await page.route('http://localhost:5000/**', route => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', route => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-09' })
  await page.route('**/accounting/fiscal-overview?*', route => route.fulfill({ json: { year: 2026, thresholds: null, rows: [] } }))
  let expenses: Record<string, unknown>[] = []
  let saved: Record<string, unknown> | null = null
  const expense = { id: 'expense', documentId: 'document', pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'Nedefinit',
    itemName: 'bon.pdf', deductibleLabel: 'De clasificat', amountRon: null, year: 2026, month: 10, documentStatus: 'Pending',
    originalFileName: 'bon.pdf', expenseDate: null, supplierName: null, vatAmount: null, documentTypeLabel: null, status: 'Draft' }
  await page.route(`${endpoint}*`, route => {
    if (route.request().method() === 'POST') { expenses = [expense]; return route.fulfill({ json: expense }) }
    return route.fulfill({ json: expenses })
  })
  let readings = 0
  await page.route(`${endpoint}/expense/suggestion*`, route => {
    const ready = !delayed || readings++ > 0
    return route.fulfill({ json: {
    supplierName: 'OMV PETROM', date: '2026-10-03', total: 320, vat: 55.54, documentType: 'Bon fiscal', category: 'FUEL',
    number: 'BF100', personalAmount: 20, currency: 'RON', ready,
    categories: [{ category: 'FUEL', label: 'Combustibil', percent: 50 }],
    payments: [{ id: 'bank-payment', date: '2026-10-03', amount: 320, description: 'OMV PETROM card' }],
    ledgerEntryId: null, paymentMethod: null, paymentDate: null,
    ...(!ready ? { supplierName: null, date: null, total: null, vat: null, documentType: null, category: null, number: null, personalAmount: 0 } : {}),
  } }) })
  await page.route(`${endpoint}/expense`, route => {
    expect(route.request().method()).toBe('PUT')
    saved = route.request().postDataJSON()
    // Cardul fără tranzacție: bonul rămâne în așteptare, fără plată în registru.
    const awaitingPayment = saved!.paymentMethod === 'Bank' && !saved!.ledgerEntryId
    expenses = [{ ...expense, ...saved, status: 'Confirmed', documentStatus: 'Verified', ledgerEntryId: awaitingPayment ? null : 'ledger', awaitingPayment,
      paymentMethod: saved!.paymentMethod, paymentDate: saved!.paymentDate, deductibleAmount: 150, deductibleLabel: '50%' }]
    return route.fulfill({ json: expenses[0] })
  })
  // Plata cheltuielii aprobate, așa cum o întoarce registrul.
  await page.route(`**/accounting/pfas/${PFA}/ledger?*`, route => {
    const view = new URL(route.request().url()).searchParams.get('view')
    const items = saved && view === 'LINKED' ? [{ id: 'ledger', pfaId: PFA, date: '2026-10-03', documentLabel: 'BF100', source: 'UPLOAD', sourceDocumentId: 'document',
      eFacturaMessageId: null, externalId: null, amount: -320, currency: 'RON', description: 'Combustibil', counterparty: 'OMV PETROM', paymentMethod: 'CASH',
      transactionType: 'EXPENSE', category: 'FUEL', deductibilityType: null, deductiblePercent: 50, deductibleAmount: 150, refDeductibleAmount: 150, deductibilityRule: null,
      status: 'AUTO_IMPORTED', reconciliationStatus: 'MATCHED', accountingPeriod: '2026-10', closedPeriodFlag: false, rowVersion: '1' }] : []
    return route.fulfill({ json: { items, page: 1, pageSize: 25, total: items.length } })
  })
  await page.route(`${endpoint}/sync-sources`, route => route.fulfill({ json: ['Plățile și facturile au fost actualizate.'] }))
  return () => saved
}

test('current-month expenses: auto category, cash review and approval, immediate register amounts', async ({ page }, info) => {
  const saved = await setup(page)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-10`)
  await page.getByRole('button', { name: 'Adaugă document', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type=file]').setInputFiles({ name: 'bon.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fixture') })
  await expect(dialog.getByRole('combobox', { name: 'Categorie contabilă' })).toHaveText('Combustibil')
  await expect(dialog.getByLabel('Total plătit / de plată (lei)', { exact: true })).toHaveValue('320')
  await expect(dialog.getByText('Deductibil 50% din partea pentru activitate')).toBeVisible()
  await page.screenshot({ path: `test-results/expense-dialog-${info.project.name}.png` })
  await expect(dialog.getByRole('button', { name: 'Aprobă cheltuiala și plata' })).toBeDisabled()
  await dialog.getByRole('combobox', { name: 'Cum a fost plătită?' }).click()
  await page.getByRole('option', { name: 'Numerar', exact: true }).click()
  await dialog.getByRole('button', { name: 'Aprobă cheltuiala și plata' }).click()
  await expect(dialog).not.toBeVisible()
  expect(saved()).toMatchObject({ accountingCategory: 'FUEL', personalAmount: 20, amountRon: 320,
    paymentMethod: 'Cash', paymentDate: '2026-10-03', approveDocument: true })
  // Cheltuiala în numerar e la „Asociate”, în același tab cu cele din bancă, cu partea deductibilă din REF.
  await expect(page.getByRole('button', { name: 'De rezolvat', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Asociate', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Numerar' })).toBeVisible()
  await expect(page.getByRole('cell', { name: '150,00 lei' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.getByRole('tab', { name: 'Luna', exact: true }).click()
  await expect(page.getByText(/Procesarea declarațiilor și închiderea lunii devin disponibile/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Generează', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Procesează', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Închide luna/ })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
})

test('background extraction preserves manual edits while proposing the category automatically', async ({ page }) => {
  await setup(page, true)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-10`)
  await page.getByRole('button', { name: 'Adaugă document', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type=file]').setInputFiles({ name: 'bon.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fixture') })
  await expect(dialog.getByText(/Documentul se citește în fundal/)).toBeVisible()
  await dialog.getByLabel('Furnizor', { exact: true }).fill('Furnizor corectat manual')
  await dialog.getByLabel('Total plătit / de plată (lei)', { exact: true }).fill('345')
  await expect(dialog.getByRole('combobox', { name: 'Categorie contabilă' })).toHaveText('Combustibil')
  await expect(dialog.getByLabel('Furnizor', { exact: true })).toHaveValue('Furnizor corectat manual')
  await expect(dialog.getByLabel('Total plătit / de plată (lei)', { exact: true })).toHaveValue('345')
})

test('card receipt: saved without choosing a transaction, then waits for it outside the to-do count', async ({ page }, info) => {
  const saved = await setup(page)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-10`)
  await page.getByRole('button', { name: 'Adaugă document', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type=file]').setInputFiles({ name: 'bon.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fixture') })
  await dialog.getByRole('combobox', { name: 'Cum a fost plătită?' }).click()
  await page.getByRole('option', { name: 'Card / transfer bancar', exact: true }).click()
  await expect(dialog.getByRole('combobox', { name: 'Plata din bancă', exact: true })).toHaveCount(0)
  await expect(dialog.getByLabel('Data plății', { exact: true })).toHaveCount(0)
  await dialog.getByText('Bonul așteaptă plata din bancă și se leagă singur de ea.').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `test-results/card-dialog-${info.project.name}.png` })
  await dialog.getByRole('button', { name: 'Aprobă cheltuiala și plata' }).click()
  await expect(dialog).not.toBeVisible()
  expect(saved()).toMatchObject({ ledgerEntryId: null, paymentMethod: 'Bank', paymentDate: null, amountRon: 320 })

  await page.getByRole('button', { name: 'De rezolvat', exact: true }).click()
  const row = page.getByRole('listitem').filter({ hasText: 'așteaptă plata din bancă' })
  await expect(row).toHaveCount(1)
  await expect(row.getByRole('button', { name: 'Verifică' })).toBeVisible()
  await row.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `test-results/card-waiting-${info.project.name}.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
})

test('rejecting an expense asks why, then shows it rejected with the reason and no actions', async ({ page }) => {
  await setup(page)
  const pending = { id: 'expense', documentId: 'document', pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'Nedefinit',
    itemName: 'bon-gresit.jpg', deductibleLabel: 'De clasificat', amountRon: null, year: 2026, month: 10, documentStatus: 'Pending',
    originalFileName: 'bon-gresit.jpg', expenseDate: null, supplierName: null, vatAmount: null, documentTypeLabel: null, status: 'Draft' }
  let current: Record<string, unknown> = pending
  const writes: Record<string, unknown>[] = []
  await page.route(`${endpoint}*`, route => route.fulfill({ json: [current] }))
  await page.route('**/documents/document/status', route => {
    const body = route.request().postDataJSON()
    writes.push(body)
    current = { ...pending, documentStatus: 'Rejected', documentReviewNote: body.note }
    return route.fulfill({ status: 200, json: {} })
  })

  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-10`)
  await page.getByRole('button', { name: 'De rezolvat (1)' }).click()
  await page.getByRole('button', { name: 'Respinge', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Motivul respingerii').fill('Bonul nu e lizibil.')
  await dialog.getByRole('button', { name: 'Respinge documentul', exact: true }).click()

  await expect(dialog).not.toBeVisible()
  expect(writes).toEqual([{ status: 'Rejected', note: 'Bonul nu e lizibil.' }])
  await expect(page.getByText('Respinsă', { exact: true })).toBeVisible()
  await expect(page.getByText('Motiv: Bonul nu e lizibil.')).toBeVisible()
  for (const name of ['Respinge', 'Asociază', 'Deschide documentul']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
})

test('client: the card printed on the receipt is preselected and no transaction is asked for', async ({ page }, info) => {
  await mockPfaSession(page)
  await mockPfaPages(page)
  const sheet = { id: 'expense', documentId: 'document', pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'Nedefinit', itemName: 'bon.pdf',
    deductibleLabel: 'De clasificat', amountRon: null, year: 2026, month: 10, documentStatus: 'Pending', originalFileName: 'bon.pdf',
    expenseDate: null, supplierName: null, vatAmount: null, documentTypeLabel: null, status: 'Draft' }
  let current: Record<string, unknown> | null = null
  let sent: Record<string, unknown> | null = null
  await page.route(/\/pfa-registrations\/[^/]+\/deductible-expenses(\?.*)?$/, route => {
    if (route.request().method() === 'POST') { current = sheet; return route.fulfill({ json: sheet }) }
    return route.fulfill({ json: current ? [current] : [] })
  })
  await page.route(/deductible-expenses\/expense\/suggestion/, route => route.fulfill({ json: {
    supplierName: 'OMV PETROM', date: '2026-10-03', total: 320, vat: 55.54, documentType: 'Bon fiscal', category: 'FUEL', number: 'BF100',
    personalAmount: 0, currency: 'RON', ready: true, categories: [{ category: 'FUEL', label: 'Combustibil', percent: 50 }], payments: [],
    ledgerEntryId: null, paymentMethod: 'Bank', paymentDate: null } }))
  await page.route(/deductible-expenses\/expense$/, route => {
    sent = route.request().postDataJSON()
    current = { ...sheet, ...sent, supplierName: 'OMV PETROM', expenseDate: '2026-10-03', status: 'Confirmed', awaitingPayment: true, ledgerEntryId: null }
    return route.fulfill({ json: current })
  })
  await page.goto('/app/dashboard/contabilitate/cheltuieli')
  await page.getByRole('button', { name: 'Adaugă cheltuială' }).first().click()
  const dialog = page.getByRole('dialog')
  await page.locator('input[type=file]').first().setInputFiles({ name: 'bon.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fixture') })
  await expect(dialog.getByText('Bonul așteaptă plata din bancă și se leagă singur de ea.')).toBeVisible()
  await expect(dialog.getByText('Tranzacția din bancă')).toHaveCount(0)
  await dialog.getByText('Bonul așteaptă plata din bancă').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `test-results/card-client-${info.project.name}.png` })
  await dialog.getByRole('button', { name: 'Confirmă' }).click()
  await expect(dialog).not.toBeVisible()
  expect(sent).toMatchObject({ paymentMethod: 'Bank', paymentDate: null, ledgerEntryId: null })
  await expect(page.getByText('Așteaptă plata').filter({ visible: true }).first()).toBeVisible()
})
