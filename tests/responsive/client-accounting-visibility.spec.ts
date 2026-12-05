import { expect, test, type Page } from '@playwright/test'

const API = 'http://localhost:5000'
const ROOT = '/app/dashboard/contabilitate'
const year = new Date().getFullYear()
test.setTimeout(60_000)

async function owner(page: Page, plan: 'PfaAlone' | 'PfaFull' = 'PfaAlone') {
  await page.route(`${API}/**`, route => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, route => route.fulfill({ json: { accessToken: 'test', role: 'Client', userId: 'owner' } }))
  await page.route(`${API}/users/dashboard-summary`, route => route.fulfill({ json: { pfaStatus: 'Approved', pfaRegistrationId: 'own-pfa' } }))
  await page.route(`${API}/users/profile`, route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Ionescu', role: 'Client' } }))
  await page.route(`${API}/payments/subscription`, route => route.fulfill({ json: { pfaStatus: 'Approved', onboardingSectionsValidated: true, status: 'Active', dashboardAccessGranted: true, plan, canManageRegisters: plan === 'PfaAlone', canGenerateDeclarations: plan === 'PfaAlone' } }))
  await page.route(`${API}/pfa/inventory`, route => route.fulfill({ status: 204 }))
  await page.route(`${API}/pfa/accounting/registers/rjip?*`, route => route.fulfill({ json: { pfaId: 'own-pfa', from: `${year}-01-01`, to: `${year}-12-31`, rows: [{ ledgerEntryId: 'payment', no: 1, date: `${year}-03-10`, document: 'Raport Z 17', operation: 'Încasări cash din curse', cashIn: 125, bankIn: 0, cashOut: 0, bankOut: 0, exception: null }], monthTotals: [{ period: `${year}-03`, cashIn: 125, bankIn: 0, cashOut: 0, bankOut: 0 }] } }))
  await page.route(`${API}/pfa/accounting/registers/ref?*`, route => route.fulfill({ json: { pfaId: 'own-pfa', year, status: 'CURRENT', asOf: null, rows: [{ calculationElement: 'Venit brut', value: 125, contributions: [{ ledgerEntryId: 'payment', date: `${year}-03-10`, label: 'Raport Z 17', value: 125 }] }] } }))
  await page.route(`${API}/pfa/accounting/spv`, route => route.fulfill({ json: { lastSyncAtUtc: null, messages: [{ id: 'own-message', type: 'NOTIFICARE', createdAtUtc: `${year}-03-11T10:00:00Z`, details: 'Mesaj ANAF pentru Ana', note: 'Verificat de contabil', status: 'PROCESSED', hasDocument: true }], requests: [] } }))
  await page.route(`${API}/pfa/accounting/efactura`, route => route.fulfill({ json: { link: { status: 'ACTIVE', lastSyncAtUtc: `${year}-03-11T10:00:00Z` }, messages: [{ id: 'own-invoice', kind: 'RECEIVED', invoiceNumber: 'UB-123', supplierName: 'Uber', customerName: 'ANA PFA', createdAtUtc: `${year}-03-11T10:00:00Z`, totalAmount: 100, currency: 'RON', paymentStatus: 'UNPAID', downloaded: true }, { id: 'ride-invoice', kind: 'SENT', isRideInvoice: true, ridePlatform: 'BOLT', invoiceNumber: '45', supplierName: 'ANA PFA', customerName: 'Tala Marae', createdAtUtc: `${year}-03-12T20:19:00Z`, totalAmount: 29.9, prepaidAmount: 29.9, currency: 'RON', paymentStatus: 'UNPAID', downloaded: true, details: 'Factura nu poate fi comunicata catre destinatar (BT-47 lipsa identificator sau factura raportata in relatia B2C).' }] } }))
}

test('PFAlone își vede registrele și sursa rândurilor fiscale', async ({ page }, info) => {
  await owner(page)
  await page.goto(`${ROOT}/registre`)
  await expect(page.getByRole('heading', { name: 'Registrul-jurnal de încasări și plăți (RJIP)', exact: true })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByRole('cell', { name: 'Raport Z 17', exact: false })).toBeVisible()
  await expect(page.getByText('Încasări cash', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Evidență fiscală', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Venit brut', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Arată operațiunile' }).click()
  await expect(page.getByRole('cell', { name: /Raport Z 17/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `test-results/client-registers-${info.project.name}.png`, fullPage: true })
})

test('PFAlone își trece singur încasările și le poate șterge', async ({ page }) => {
  await owner(page)
  const added: unknown[] = []
  await page.route(`${API}/pfa/accounting/registers/entries`, route => { added.push(route.request().postDataJSON()); return route.fulfill({ json: {} }) })
  const deleted = page.waitForRequest(request => request.method() === 'DELETE' && request.url().endsWith('/pfa/accounting/registers/entries/payment'))
  await page.route(`${API}/pfa/accounting/registers/entries/payment`, route => route.fulfill({ status: 204 }))
  await page.goto(`${ROOT}/registre`)
  await expect(page.getByRole('cell', { name: 'Raport Z 17', exact: false })).toBeVisible({ timeout: 45_000 })
  await page.getByLabel('Document').fill('Chitanța 12')
  await page.getByLabel('Explicație').fill('Cursă în numerar')
  await page.getByLabel('Sumă (lei)').fill('80,50')
  await page.getByRole('main').getByRole('button', { name: 'Adaugă', exact: true }).click()
  await expect.poll(() => added.length).toBe(1)
  expect(added[0]).toMatchObject({ documentLabel: 'Chitanța 12', description: 'Cursă în numerar', transactionType: 'INCOME', paymentMethod: 'BANK', amount: 80.5 })
  await page.getByRole('button', { name: 'Șterge' }).first().click()
  await deleted
})

test('PFA Full nu vede registrele și nici generatorul de declarații', async ({ page }) => {
  await owner(page, 'PfaFull')
  await page.goto(`${ROOT}/registre`)
  await expect(page).toHaveURL(/\/app\/dashboard$/, { timeout: 45_000 })
  await expect(page.getByRole('link', { name: 'Registrele mele' })).toHaveCount(0)
  // La PFA Full, „Declarații” arată ce depune contabilul: fără generator.
  await page.goto(`${ROOT}/declaratii`)
  await expect(page.getByRole('heading', { name: 'Depuse de contabil' })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByRole('button', { name: 'Generează lunare' })).toHaveCount(0)
})

test('PFAlone generează declarațiile și descarcă XML-ul', async ({ page }) => {
  await owner(page)
  let generated = false
  await page.route(`${API}/pfa/accounting/own-declarations?*`, route => route.fulfill({ json: generated
    ? [{ declarationId: 'd100', type: 'D100', period: `${year - 1}-12`, amount: 12, dueDate: `${year}-01-25`, status: 'GENERATED', xmlDocumentId: 'xml-1' }]
    : [] }))
  await page.route(`${API}/pfa/accounting/own-declarations/monthly`, route => { generated = true; return route.fulfill({ json: { generated: true, message: 'Generate: D100 12,00 lei.' } }) })
  await page.route(`${API}/documents/xml-1/download`, route => route.fulfill({ contentType: 'application/xml', body: '<declaratie100 />' }))
  await page.goto(`${ROOT}/declaratii`)
  await expect(page.getByRole('button', { name: 'Generează lunare' })).toBeVisible({ timeout: 45_000 })
  await page.getByRole('button', { name: 'Generează lunare' }).click()
  await expect(page.getByText('Generate: D100 12,00 lei.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descarcă' }).click()
  expect((await download).suggestedFilename()).toBe(`D100_${year - 1}-12.xml`)
})

test('PFA vede mesajele SPV, facturile și poate descărca XML-ul propriu', async ({ page }, info) => {
  await owner(page)
  await page.route(`${API}/pfa/accounting/efactura/own-invoice/xml`, route => route.fulfill({ contentType: 'application/xml', body: '<Invoice />' }))
  await page.goto(`${ROOT}/spv-efactura`)
  await expect(page.getByText('Mesaj ANAF pentru Ana')).toBeVisible()
  // Nota contabilului se vede când deschizi mesajul, ca într-un inbox.
  await page.getByText('Mesaj ANAF pentru Ana').click()
  await expect(page.getByText('Verificat de contabil', { exact: true })).toBeVisible()
  await page.getByRole('tab', { name: /e-Factura/ }).click()
  await expect(page.getByText(/UB-123/)).toBeVisible()
  await expect(page.getByText(/Neplătită/)).toBeVisible()
  // Factura cursei are pagina ei, „Facturi curse”.
  await expect(page.getByText('Tala Marae', { exact: false })).toHaveCount(0)
  await page.getByText(/UB-123/).click()
  const request = page.waitForRequest(`${API}/pfa/accounting/efactura/own-invoice/xml`)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'XML', exact: true }).click()
  await request
  expect((await download).suggestedFilename()).toBe('eFactura_own-invoice.xml')
  await page.getByRole('searchbox', { name: 'Caută factură sau firmă' }).fill('lipsă')
  await expect(page.getByText('Niciun rezultat')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Caută factură sau firmă' }).clear()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `test-results/client-anaf-${info.project.name}.png`, fullPage: true })
})

/**
 * Facturile curselor, emise de Fonoa din Uber și Bolt și aduse din SPV: totalul real (nu 0 lei),
 * fără „Neplătită” (le plătește pasagerul în aplicație), iar celelalte facturi nu apar aici.
 */
test('PFA vede facturile curselor separat, cu totalul lor', async ({ page }, info) => {
  await owner(page)
  await page.goto(`${ROOT}/facturi`)
  const list = page.getByTestId('ride-invoices')
  await expect(list.getByText('Tala Marae', { exact: true })).toBeVisible({ timeout: 45_000 })
  await expect(list.getByText('29,90 lei').first()).toBeVisible()
  await expect(list.getByText(/Neplătită/)).toHaveCount(0)
  await expect(list.getByText('UB-123', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Scadență')).toHaveCount(0)
  await expect(page.getByText('De încasat')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `test-results/ride-invoices-${info.project.name}.png`, fullPage: true })
})

test('PFA încarcă facturi vechi și scoate o factură dintre curse', async ({ page }) => {
  await owner(page)
  const marked: unknown[] = []
  let uploaded = ''
  await page.route(`${API}/pfa/accounting/efactura/ride-invoice/ride`, route => { marked.push(route.request().postDataJSON()); return route.fulfill({ status: 204 }) })
  await page.route(`${API}/pfa/accounting/efactura/import`, route => { uploaded = route.request().postDataBuffer()?.toString() ?? ''; return route.fulfill({ json: { added: 2, duplicates: 1, rejected: 0 } }) })
  await page.goto(`${ROOT}/facturi`)
  await expect(page.getByTestId('ride-invoices').getByText('Bolt', { exact: true })).toBeVisible({ timeout: 45_000 })
  await page.getByTestId('ride-upload').setInputFiles([
    { name: 'a.xml', mimeType: 'text/xml', buffer: Buffer.from('<Invoice/>') },
    { name: 'b.zip', mimeType: 'application/zip', buffer: Buffer.from('PK') },
  ])
  await expect(page.getByText('Adăugate: 2 · deja în listă: 1.')).toBeVisible()
  expect(uploaded.match(/name="files"/g)).toHaveLength(2)
  await page.getByRole('button', { name: 'Nu e cursă' }).click()
  await expect.poll(() => marked).toEqual([{ isRide: false }])
})

test('PFA poate reîncerca atunci când SPV nu răspunde', async ({ page }) => {
  await owner(page)
  let unavailable = true
  await page.route(`${API}/pfa/accounting/spv`, route => unavailable ? route.fulfill({ status: 503, json: { detail: 'SPV este indisponibil temporar.' } }) : route.fulfill({ json: { messages: [], requests: [], lastSyncAtUtc: null } }))
  await page.goto(`${ROOT}/spv-efactura`)
  await expect(page.getByRole('alert')).toBeVisible()
  unavailable = false
  await page.getByRole('button', { name: 'Reîncearcă' }).click()
  await expect(page.getByText('Niciun mesaj SPV')).toBeVisible()
})
