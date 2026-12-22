import { expect, test, type Page } from '@playwright/test'
import { clientProfileUrl, mockAccountingClient } from './fixtures/accountingClient'

/** Un singur tab „Cheltuieli” (bancă și numerar) și registre rezolvate direct în pagina lor. */
const PFA = '11111111-1111-1111-1111-111111111111'
const API = `**/accounting/pfas/${PFA}`

const payment = (id: string, over: Record<string, unknown> = {}) => ({
  id, pfaId: PFA, date: '2026-09-12', documentLabel: 'Extras 12.09.2026', source: 'BANK', sourceDocumentId: null, eFacturaMessageId: null, externalId: null,
  amount: -320, currency: 'RON', description: 'Plată card', counterparty: 'OMV PETROM', paymentMethod: 'BANK', transactionType: 'EXPENSE', category: 'FUEL',
  deductibilityType: null, deductiblePercent: 50, deductibleAmount: 160, refDeductibleAmount: 0, deductibilityRule: null, status: 'AUTO_IMPORTED',
  reconciliationStatus: 'UNMATCHED', accountingPeriod: '2026-09', closedPeriodFlag: false, rowVersion: '1', ...over,
})
const receipt = {
  id: 'expense', documentId: 'document', pfaRegistrationId: PFA, userId: 'client', catalogCategory: 'Nedefinit', itemName: 'bon.pdf', deductibleLabel: 'De clasificat',
  amountRon: 320, year: 2026, month: 9, documentStatus: 'Pending', originalFileName: 'bon.pdf', expenseDate: '2026-09-12', supplierName: 'OMV PETROM',
  vatAmount: null, documentTypeLabel: null, status: 'Draft', ledgerEntryId: null as string | null,
}

async function setup(page: Page) {
  await page.route('http://localhost:5000/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-09' })
}

async function expenses(page: Page) {
  await setup(page)
  const entries = [
    payment('bank'),
    payment('cash', { source: 'MANUAL', paymentMethod: 'CASH', amount: -45, counterparty: 'Parcare', description: 'Parcare', date: '2026-09-14' }),
    payment('phone', { amount: -715, counterparty: 'Orange Romania SA', description: 'Plata factura', date: '2026-09-20' }),
    payment('payout', { amount: 900, transactionType: 'INCOME', counterparty: 'Bolt', description: 'Payout Bolt' }),
  ]
  const documents = { client: [{ ...receipt }], open: [{ kind: 'E_FACTURA', id: 'invoice', sourceId: 'invoice', date: '2026-09-05', number: 'OR-1', supplier: 'ORANGE ROMANIA S.A.', amount: 715, summary: 'Abonament telefonie mobilă' }] }
  const view = (entry: (typeof entries)[number]) =>
    entry.transactionType !== 'EXPENSE' ? 'OTHER' : entry.sourceDocumentId || entry.eFacturaMessageId ? 'LINKED' : 'UNLINKED'
  await page.route(`${API}/ledger?*`, (route) => {
    const wanted = new URL(route.request().url()).searchParams.get('view')
    const items = entries.filter((entry) => view(entry) === wanted)
    return route.fulfill({ json: { items, page: 1, pageSize: 25, total: items.length } })
  })
  await page.route(`${API}/expense-documents/open`, (route) => route.fulfill({ json: documents.open }))
  const endpoint = `**/pfa-registrations/${PFA}/deductible-expenses`
  await page.route(endpoint, (route) => route.fulfill({ json: documents.client }))
  await page.route(`${endpoint}/expense/suggestion*`, (route) =>
    route.fulfill({
      json: {
        supplierName: 'OMV PETROM', date: '2026-09-12', total: 320, vat: null, documentType: 'Bon fiscal', category: 'FUEL', number: 'BF1', personalAmount: 0,
        currency: 'RON', ready: true, categories: [{ category: 'FUEL', label: 'Combustibil', percent: 50 }], payments: [], ledgerEntryId: null, paymentMethod: null, paymentDate: null,
      },
    }),
  )
  const sent: Record<string, unknown>[] = []
  await page.route(`${endpoint}/expense`, (route) => {
    sent.push(route.request().postDataJSON())
    entries[0].sourceDocumentId = 'document' as never
    documents.client = [{ ...receipt, ledgerEntryId: 'bank', documentStatus: 'Verified' }]
    return route.fulfill({ json: documents.client[0] })
  })
  await page.route('**/accounting/ledger-entries/phone/invoice', (route) => {
    sent.push(route.request().postDataJSON())
    Object.assign(entries[2], { eFacturaMessageId: 'invoice', invoiceSummary: 'Abonament telefonie mobilă', supplierActivity: 'Telecomunicații' })
    documents.open = []
    return route.fulfill({ json: entries[2] })
  })
  return sent
}

test('un singur tab: cheltuielile din bancă și numerar, documentele și restul mișcărilor', async ({ page }) => {
  const sent = await expenses(page)
  // Legătura veche spre „Bancă” duce în tabul nou.
  await page.goto(`${clientProfileUrl(PFA, 'banca')}&luna=2026-09`)
  await expect(page.getByRole('tab', { name: 'Cheltuieli', exact: true })).toHaveAttribute('aria-selected', 'true', { timeout: 60_000 })
  await expect(page.getByRole('tab', { name: 'Bancă' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Neasociate (3)' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Numerar' })).toBeVisible()
  await expect(page.getByText('Payout Bolt')).toHaveCount(0)
  // Documentele fără plată au tabul lor, nu stau deasupra listei.
  await expect(page.getByText('Abonament telefonie mobilă')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'De rezolvat (2)' })).toBeVisible()

  // De pe plată: bonul potrivit, apoi fișa lui, cu plata deja aleasă.
  await page.getByRole('row', { name: /OMV PETROM/ }).getByRole('button', { name: 'Asociază document' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Asociază', exact: true }).click()
  await expect(dialog.getByText(/^Plata: 12\.09\.2026 · 320,00 lei/)).toBeVisible()
  await expect(dialog.getByRole('combobox', { name: 'Cum a fost plătită?' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Aprobă cheltuiala și plata' }).click()
  await expect(dialog).toHaveCount(0)
  expect(sent[0]).toMatchObject({ paymentMethod: 'Bank', ledgerEntryId: 'bank', paymentDate: '2026-09-12', approveDocument: true })
  await expect(page.getByRole('button', { name: 'Neasociate (2)' })).toBeVisible()

  // De pe document: factura din SPV, cu plata propusă la un clic.
  await page.getByRole('button', { name: 'De rezolvat (1)' }).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('Abonament telefonie mobilă')).toBeVisible()
  await page.getByRole('button', { name: /20\.09\.2026 · 715,00 lei/ }).click()
  await expect(page.getByRole('button', { name: 'Neasociate (1)' })).toBeVisible()
  expect(sent[1]).toEqual({ eFacturaMessageId: 'invoice' })
  await expect(page.getByText('Nimic de rezolvat.')).toBeVisible()

  await page.getByRole('button', { name: 'Asociate', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Deschide documentul' })).toHaveCount(2)
  const phone = page.getByRole('row', { name: /Orange Romania SA/ })
  await expect(phone).toContainText('Abonament telefonie mobilă')
  await phone.getByRole('button', { name: 'Arată detaliile' }).click()
  await expect(page.getByText('Firma: Telecomunicații')).toBeVisible()
  await page.getByRole('button', { name: 'Alte mișcări', exact: true }).click()
  await expect(page.getByText('Payout Bolt')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})

test('bonul cu altă sumă nu se poate asocia plății', async ({ page }) => {
  await expenses(page)
  await page.goto(`${clientProfileUrl(PFA, 'cheltuieli')}&luna=2026-09`)
  await page.getByRole('row', { name: /OMV PETROM/ }).getByRole('button', { name: 'Asociază document' }).click({ timeout: 60_000 })
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Asociază', exact: true }).click()
  await dialog.getByLabel('Total plătit / de plată (lei)', { exact: true }).fill('300')
  await expect(dialog.getByText(/Totalul documentului diferă de plată/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Aprobă cheltuiala și plata' })).toBeDisabled()
})

test('registrul: ce e de rezolvat stă în tabul lui, la RJIP și la REF', async ({ page }) => {
  await setup(page)
  const option = { classification: 'BANK_FEE', label: 'Comision bancar' }
  const pending = [
    { ledgerEntryId: 'fee', date: '2026-09-02', amount: -50, bankDetails: 'Plan fee', proposal: option, options: [option], canApplyToSimilar: false, reason: 'Plată „Plan fee” fără beneficiar: alege categoria.' },
    { ledgerEntryId: 'bank', date: '2026-09-12', amount: -320, bankDetails: 'OMV', proposal: null, options: [option], canApplyToSimilar: false, reason: 'Plată fără document către OMV.' },
  ]
  let left = [...pending]
  await page.route(`${API}/registers/exceptions?*`, (route) =>
    route.fulfill({
      json: {
        pfaId: PFA, year: 2026, total: left.length,
        groups: left.map((item) => ({ kind: item.ledgerEntryId === 'fee' ? 'UNCLASSIFIED_PAYMENT' : 'MISSING_DOCUMENT', label: '', items: [item] })),
      },
    }),
  )
  await page.route(`${API}/registers/status?*`, (route) =>
    route.fulfill({ json: { rjipOk: left.length === 0, rjipExceptions: left.length, refStatus: 'CURRENT', refNet: 0, unclassified: 0, inventory: null, assetsInClassification: 0, yearStatus: 'OPEN' } }),
  )
  await page.route(`${API}/registers/rjip?*`, (route) =>
    route.fulfill({
      json: {
        pfaId: PFA, from: '2026-01-01', to: '2026-12-31', monthTotals: [],
        rows: pending.map((item, index) => ({
          ledgerEntryId: item.ledgerEntryId, no: index + 1, date: item.date, document: `Extras ${index + 1}`, operation: 'Plată', cashIn: 0, cashOut: 0, bankIn: 0, bankOut: -item.amount,
          exception: left.includes(item) ? 'MISSING_DOCUMENT' : null, bankDetails: item.bankDetails, proposal: null, source: null,
        })),
      },
    }),
  )
  await page.route(`${API}/registers/ref?*`, (route) =>
    route.fulfill({ json: { pfaId: PFA, year: 2026, status: 'CURRENT', asOf: null, rows: [{ calculationElement: 'Venit brut', value: 900, contributions: [] }] } }),
  )
  const classified: unknown[] = []
  await page.route('**/accounting/ledger-entries/fee/classify', (route) => {
    classified.push(route.request().postDataJSON())
    left = left.filter((item) => item.ledgerEntryId !== 'fee')
    return route.fulfill({ json: { classified: 1, ruleId: null } })
  })

  await page.goto(clientProfileUrl(PFA, 'registre'))
  // Registrul arată toate rândurile, la data lor; întrebările sunt în celălalt tab.
  await expect(page.getByRole('cell', { name: 'Extras 1' })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole('cell', { name: 'Extras 2' })).toBeVisible()
  await expect(page.getByText('Plată fără document către OMV.')).toHaveCount(0)
  // Insigna doar numără.
  await expect(page.getByRole('button', { name: /RJIP: 2 de rezolvat/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'De rezolvat (2)' }).click()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('Plată fără document către OMV.')).toBeVisible()

  await page.getByRole('button', { name: 'Confirmă', exact: true }).click()
  await expect(page.getByRole('button', { name: 'De rezolvat (1)' })).toBeVisible()
  await expect(page.getByText('Plan fee', { exact: true })).toHaveCount(0)
  await expect(page.getByText('RJIP: 1 de rezolvat')).toBeVisible()
  expect(classified).toEqual([{ classification: 'BANK_FEE', applyToSimilar: false }])
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Rândul rezolvat rămâne în registru, la luna lui.
  await page.getByRole('button', { name: 'Registru', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Extras 1' })).toBeVisible()

  // Același comutator la REF.
  await page.getByRole('tab', { name: 'Evidență fiscală' }).click()
  await expect(page.getByRole('cell', { name: 'Venit brut' })).toBeVisible()
  await expect(page.getByText('Plată fără document către OMV.')).toHaveCount(0)
  await page.getByRole('button', { name: 'De rezolvat (1)' }).click()
  await expect(page.getByText('Plată fără document către OMV.')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Venit brut' })).toHaveCount(0)

  // Documentul lipsă se caută chiar de aici.
  await page.getByRole('button', { name: 'Asociază document', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Încarcă document nou' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})

test('fișa clientului se deschide pe luna curentă, nu pe cea trecută', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00+02:00'))
  await setup(page)
  await page.goto(clientProfileUrl(PFA, 'cheltuieli'))
  await expect(page.getByRole('combobox', { name: 'Luna', exact: true })).toHaveText(/decembrie 2026/i, { timeout: 60_000 })
  await expect(page.getByLabel('De la', { exact: true })).toHaveValue('01.12.2026')
})
