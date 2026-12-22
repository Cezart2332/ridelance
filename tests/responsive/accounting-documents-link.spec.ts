import { expect, test, type Page } from '@playwright/test'

/** Tabul „Documente” al fișei și cheltuielile din contabilitate spun același lucru despre un bon. */
const PFA = '11111111-1111-1111-1111-111111111111'
const WHY = 'Pe document e CUI-ul de client 42353105, al PFA-ului e 12345674.'
const client = { id: PFA, userId: 'client', userName: 'Ion Popescu', userEmail: 'ion@example.test', fullName: 'Ion Popescu PFA', phone: '0722000000', cui: '12345674', registrationType: 'ExistingPfa', status: 'Approved', accountStatus: 'Activ', documentCount: 3, awaitingAdminAction: false, onboardingCompletedAtUtc: '2026-08-01T08:00:00Z', createdAtUtc: '2026-08-01T10:00:00Z', lastActivityAtUtc: '2026-09-14T08:00:00Z' }

async function setup(page: Page) {
  let approved = false
  const writes: unknown[] = []
  const doc = (id: string, over: Record<string, unknown> = {}) => ({
    id, originalFileName: `${id}.jpg`, category: 'Cheltuiala', status: 'Pending', fileSize: 120400, uploadedAtUtc: '2026-09-14T08:00:00Z', aiStatus: 'Read', aiRequiresManualReview: false,
    origin: 'UserUpload', isUserFacing: true, contentType: 'image/jpeg', expense: null, ...over,
  })
  const linked = (id: string, supplier: string, amount: number, settled: boolean) => ({ ledgerEntryId: `entry-${id}`, date: '2026-09-12', amount, supplier, settled, reviewReason: settled ? null : WHY })
  const entry = (id: string, supplier: string, amount: number, held: boolean) => ({
    id: `entry-${id}`, pfaId: PFA, date: '2026-09-12', documentLabel: 'BF100', source: 'UPLOAD', sourceDocumentId: id, eFacturaMessageId: null, externalId: null, amount, currency: 'RON',
    description: 'Combustibil', counterparty: supplier, paymentMethod: 'CASH', transactionType: 'EXPENSE', category: 'FUEL', deductibilityType: 'PERCENT_50', deductiblePercent: 50,
    deductibleAmount: -amount / 2, refDeductibleAmount: held ? 0 : -amount / 2, deductibilityRule: null, status: 'AUTO_IMPORTED', reconciliationStatus: held ? 'NEEDS_REVIEW' : 'MATCHED',
    exception: held ? 'DOCUMENT_TO_REVIEW' : null, reviewReason: held ? WHY : null, accountingPeriod: '2026-09', closedPeriodFlag: false, rowVersion: '1',
  })
  await page.route('http://localhost:5000/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'admin', role: 'Admin' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Cezar', lastName: 'Popescu', role: 'Admin' } }))
  await page.route(/\/pfa-registrations(\?.*)?$/, (route) => route.fulfill({ json: { items: [client] } }))
  await page.route('**/pfa-registrations/*/onboarding', (route) => route.fulfill({ json: { pfaRegistrationId: PFA, pfaStatus: 'Approved', sections: [], steps: [] } }))
  await page.route('**/admin/pfas/*/details', (route) => route.fulfill({ json: { ...client, companyName: client.fullName, email: client.userEmail, plan: 'PFA Full', subscriptionStatus: 'Activ', activityLog: [] } }))
  await page.route(/\/documents(?:\?.*)?$/, (route) =>
    route.fulfill({
      json: [
        doc('asociat', { expense: linked('asociat', 'OMV PETROM', -320, true) }),
        doc('altcui', { status: approved ? 'Verified' : 'Pending', expense: { ...linked('altcui', 'ARI GAS', -149.31, approved) } }),
        doc('faraplata'),
      ],
    }),
  )
  await page.route('**/documents/altcui/status', (route) => {
    writes.push(route.request().postDataJSON())
    approved = true
    return route.fulfill({ status: 204 })
  })
  const API = `**/accounting/pfas/${PFA}`
  await page.route(`${API}/summary`, (route) =>
    route.fulfill({
      json: {
        id: PFA, name: client.fullName, cui: '12345674', realSystem: true, vatPayer: false, art317: false, art317ActivationDate: null, platforms: ['BOLT'],
        engagement: { status: 'ACTIVE', startDate: '2026-01-01', endDate: null }, currentPeriod: '2026-09', currentMonthStatus: 'NOT_PROCESSED',
        cash: { status: 'NOT_REQUIRED_CURRENT_CONFIGURATION', cashRequested: false, cashEnabled: false, activationDate: null, verifiedBy: null, evidenceFile: null },
        readOnly: false, retentionUntil: null, client: { userId: 'client', email: client.userEmail, phone: null },
      },
    }),
  )
  await page.route(`${API}/ledger?*`, (route) => {
    const items = new URL(route.request().url()).searchParams.get('view') === 'LINKED' ? [entry('asociat', 'OMV PETROM', -320, false), entry('altcui', 'ARI GAS', -149.31, !approved)] : []
    return route.fulfill({ json: { items, page: 1, pageSize: 25, total: items.length } })
  })
  await page.route(`**/pfa-registrations/${PFA}/deductible-expenses`, (route) =>
    route.fulfill({
      json: ['asociat', 'altcui'].map((id) => ({
        id: `expense-${id}`, documentId: id, pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'FUEL', itemName: 'Combustibil', deductibleLabel: '50%', amountRon: 320, year: 2026, month: 9,
        documentStatus: id === 'altcui' && approved ? 'Verified' : 'Pending', originalFileName: `${id}.jpg`, expenseDate: '2026-09-12', supplierName: null, vatAmount: null, documentTypeLabel: null, status: 'Confirmed', ledgerEntryId: `entry-${id}`,
      })),
    }),
  )
  await page.route(`${API}/registers/exceptions?*`, (route) =>
    route.fulfill({
      json: {
        pfaId: PFA, year: 2026, total: approved ? 0 : 1,
        groups: approved ? [] : [{ kind: 'DOCUMENT_TO_REVIEW', label: 'Document de aprobat', items: [{ ledgerEntryId: 'entry-altcui', date: '2026-09-12', amount: -149.31, bankDetails: 'Combustibil', proposal: null, options: [], canApplyToSimilar: false, reason: WHY, documentId: 'altcui' }] }],
      },
    }),
  )
  await page.route(`${API}/registers/status?*`, (route) => route.fulfill({ json: { rjipOk: false, rjipExceptions: 1, refStatus: 'CURRENT', refNet: 0, unclassified: 0, inventory: null, assetsInClassification: 0, yearStatus: 'OPEN' } }))
  await page.route(`${API}/registers/rjip?*`, (route) => route.fulfill({ json: { pfaId: PFA, from: '2026-01-01', to: '2026-12-31', rows: [], monthTotals: [] } }))
  return writes
}

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)

test('Documente: bonul asociat nu mai e de verificat, iar de pe el ajungi la cheltuială', async ({ page }, info) => {
  await setup(page)
  await page.goto('/admin?tab=clienti&user=client&section=documente')
  const linked = page.getByRole('article').filter({ hasText: 'asociat.jpg' })
  await expect(linked).toBeVisible({ timeout: 60_000 })
  await expect(linked.getByText('Asociat', { exact: true })).toBeVisible()
  await expect(linked).toContainText('OMV PETROM · -320,00 lei · 12.09.2026')
  await expect(linked.getByRole('button', { name: 'Aprobă', exact: true })).toHaveCount(0)
  const held = page.getByRole('article').filter({ hasText: 'altcui.jpg' })
  await expect(held.getByText('De verificat', { exact: true })).toBeVisible()
  await expect(held.getByText(WHY)).toBeVisible()
  await expect(page.getByRole('tab', { name: /^De verificat/ })).toContainText('2')
  await page.screenshot({ path: `test-results/documents-link-${info.project.name}.png`, fullPage: true })
  expect(await fits(page)).toBe(true)

  await page.getByRole('tab', { name: /^Asociate/ }).click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await linked.getByRole('button', { name: 'Vezi cheltuiala' }).click()
  await expect(page.getByRole('tab', { name: 'Cheltuieli', exact: true })).toHaveAttribute('aria-selected', 'true')
  const row = page.getByRole('row', { name: /ARI GAS/ })
  await expect(row).toContainText(WHY)
  await expect(row).toContainText('0,00 lei')
  await expect(row.getByText('Document de aprobat')).toBeVisible()
  await expect(row.getByRole('button', { name: 'Aprobă documentul' })).toBeVisible()
  // Asociat și luat în calcul: nu mai cere aprobare nici aici.
  const counted = page.getByRole('row', { name: /OMV PETROM/ })
  await expect(counted).toContainText('160,00 lei')
  await expect(counted.getByText('Document de aprobat')).toHaveCount(0)
  await page.screenshot({ path: `test-results/documents-expense-${info.project.name}.png`, fullPage: true })
  expect(await fits(page)).toBe(true)
})

test('RJIP: documentul cu alt CUI se aprobă din „De rezolvat”', async ({ page }, info) => {
  const writes = await setup(page)
  await page.goto('/admin?tab=clienti&user=client&sectiune=registre')
  await page.getByRole('button', { name: 'De rezolvat (1)' }).click({ timeout: 60_000 })
  await expect(page.getByText(WHY)).toBeVisible()
  await expect(page.getByText('Fără propunere')).toHaveCount(0)
  await page.screenshot({ path: `test-results/documents-rjip-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Aprobă documentul' }).click()
  await expect(page.getByText('Nimic de rezolvat.')).toBeVisible()
  expect(writes).toEqual([{ status: 'Verified', note: null }])
  expect(await fits(page)).toBe(true)
})
