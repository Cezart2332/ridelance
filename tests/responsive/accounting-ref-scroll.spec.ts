import { expect, test } from '@playwright/test'
import { clientProfileUrl, mockAccountingClient } from './fixtures/accountingClient'

/** REF: lista operațiunilor spune câte sunt și câte mai urmează sub marginea ei. */
const PFA = '11111111-1111-1111-1111-111111111111'
const API = `**/accounting/pfas/${PFA}`

test('REF: cheltuielile de sub margine se văd că există și se derulează până la ultima', async ({ page }, info) => {
  await page.route('http://localhost:5000/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-09' })
  const item = (index: number) => ({
    ledgerEntryId: `e${index}`, assetId: null, date: `2026-11-${String(index).padStart(2, '0')}`, value: index * 10,
    label: index % 3 ? `Cheltuiala ${index}` : `Tranzactie efectuata prin George Banking, data valutei 24-11-2026, Decontare -Beneficiar: Furnizor ${index}; Detalii: Plata Ion Popescu Persoana Fizica Autorizata`,
  })
  await page.route(`${API}/registers/ref?*`, (route) =>
    route.fulfill({
      json: {
        pfaId: PFA, year: 2026, status: 'CURRENT', asOf: null,
        rows: [
          { calculationElement: 'Venit brut', value: 30, contributions: [item(1), item(2)] },
          { calculationElement: 'Cheltuieli deductibile', value: 1050, contributions: Array.from({ length: 14 }, (_, index) => item(index + 1)) },
          { calculationElement: 'Venit net anual', value: 0, contributions: [] },
        ],
      },
    }),
  )
  await page.route(`${API}/registers/exceptions?*`, (route) => route.fulfill({ json: { pfaId: PFA, year: 2026, total: 0, groups: [] } }))
  await page.route(`${API}/registers/rjip?*`, (route) => route.fulfill({ json: { pfaId: PFA, from: '2026-01-01', to: '2026-12-31', rows: [], monthTotals: [] } }))
  await page.route(`${API}/registers/status?*`, (route) => route.fulfill({ json: { rjipOk: true, rjipExceptions: 0, refStatus: 'CURRENT', refNet: 0, unclassified: 0, inventory: null, assetsInClassification: 0, yearStatus: 'OPEN' } }))

  await page.goto(clientProfileUrl(PFA, 'registre'))
  await page.getByRole('tab', { name: 'Evidență fiscală' }).or(page.getByRole('button', { name: 'Evidență fiscală' })).first().click({ timeout: 60_000 })
  const expenses = page.getByRole('row', { name: /Cheltuieli deductibile/ })
  await expect(expenses).toContainText('14')

  // Lista scurtă încape: fără buton.
  await page.getByRole('row', { name: /Venit brut/ }).click()
  await expect(page.getByRole('button', { name: /^Încă / })).toHaveCount(0)
  await page.getByRole('row', { name: /Venit brut/ }).click()

  await expenses.click()
  const more = page.getByRole('button', { name: /^Încă \d+$/ })
  await expect(more).toBeVisible()
  await page.locator('.ac-more').scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `test-results/ref-scroll-${info.project.name}.png` })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)

  const remaining = async () => Number(((await more.textContent()) ?? '').replace(/\D/g, ''))
  const before = await remaining()
  await more.click()
  await expect.poll(async () => ((await more.count()) ? remaining() : 0)).toBeLessThan(before)
  await page.locator('.ac-drill').evaluate((element) => element.scrollTo({ top: element.scrollHeight }))
  await expect(more).toHaveCount(0)
  await expect(page.getByText('Cheltuiala 14')).toBeInViewport()
  await page.screenshot({ path: `test-results/ref-scroll-end-${info.project.name}.png` })
})
