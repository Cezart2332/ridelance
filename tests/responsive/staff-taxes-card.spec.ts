import { expect, test, type Page } from '@playwright/test'
import { clientProfileUrl, mockAccountingClient } from './fixtures/accountingClient'

const PFA = '11111111-1111-1111-1111-111111111111'
const component = (name: string, amount: number | null) => ({
  component: name, status: amount === null ? 'INSUFFICIENT_DATA' : 'ESTIMATED', amount, reasonCode: amount === null ? 'NO_ACCOUNTING_DATA' : null, missingInputs: [], breakdown: null,
})

async function open(page: Page, amounts: [number, number, number] | null) {
  await page.route('http://localhost:5000/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await page.route('**/accounting/fiscal-overview?*', (route) => route.fulfill({ json: { year: 2026, thresholds: null, rows: [] } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client-1', name: 'ION POPESCU PFA', email: 'ion@example.test' })
  await page.route('**/fiscal-profiles/**', (route) => route.fulfill({ status: 404, json: { detail: 'Nu am găsit PFA-ul.' } }))
  await page.route('**/estimated-taxes/**', (route) => route.fulfill({
    json: {
      taxYear: 2026, locked: false, profileStatus: 'COMPLETED', asOf: '2026-12-01', status: amounts ? 'ESTIMATED' : 'INSUFFICIENT_DATA', stale: false,
      reserve: { status: amounts ? 'ESTIMATED' : 'INSUFFICIENT_DATA', total: amounts ? 2667 : null, weekly: null, annualEstimated: null, missing: [], reasonCode: amounts ? null : 'NO_ACCOUNTING_DATA', existingReserve: null, existingReserveAssumedZero: true, recordedTaxPayments: 0 },
      components: ['CAS', 'CASS', 'INCOME_TAX'].map((name, index) => component(name, amounts ? amounts[index] : null)),
      warnings: [], ruleVersion: '2026.1', profileRevision: 1,
      thresholds: { incomeYtd: amounts ? 3514.72 : 0, netAnnualEstimated: amounts ? 2636.04 : null, vatThreshold: 395000, cas12: 48600, cas24: 97200 },
      accounting: { grossIncome: amounts ? 3514.72 : null, expenses: amounts ? 878.68 : 0, netIncome: amounts ? 2636.04 : null },
    },
  }))
  await page.route(`**/accounting/pfas/${PFA}/settings`, (route) => route.fulfill({
    json: {
      pfaId: PFA, realSystem: true, vatPayer: false, art317: { enabled: false, activationDate: null, vatCode: null }, platforms: ['UBER'], vehicleDeductibility: '50_PERCENT',
      cash: { status: 'NOT_REQUIRED_CURRENT_CONFIGURATION', cashRequested: false, cashEnabled: false, activationDate: null, verifiedBy: null, evidenceFile: null },
      history: [], categoryDeductibility: [],
    },
  }))
  await page.goto(clientProfileUrl(PFA, 'setari'))
  await page.getByRole('button', { name: 'Mai multe acțiuni' }).first().click({ timeout: 60_000 })
  await page.getByRole('menuitem', { name: 'Profil fiscal' }).click()
  return page.getByTestId('estimated-taxes-card')
}

test.describe('Taxele din fișa contabilă', () => {
  test.setTimeout(90_000)

  test('arată cifrele contabile, fără rezervă săptămânală și fără proiecție', async ({ page }, info) => {
    const card = await open(page, [0, 2430, 237])
    await expect(card.getByText('Taxe la zi')).toBeVisible()
    await expect(card.getByTestId('due-amount')).toHaveText('2.667,00 lei')
    await expect(card.getByText('3.514,72 lei').first()).toBeVisible()
    await expect(card.getByText('878,68 lei')).toBeVisible()
    await expect(card.getByText(/săptămân/i)).toHaveCount(0)
    await expect(card.getByText(/Net anual estimat|Istoric rulări/)).toHaveCount(0)
    await expect(card.getByRole('button', { name: 'Recalculează' })).toHaveCount(0)
    await card.screenshot({ path: `test-results/staff-taxes-card-${info.project.name}.png` })
  })

  test('fără documente spune ce lipsește, nu o sumă', async ({ page }) => {
    const card = await open(page, null)
    await expect(card.getByText(/Nu există rapoarte de platformă confirmate/).first()).toBeVisible()
    await expect(card.getByTestId('due-amount')).toHaveCount(0)
  })
})
