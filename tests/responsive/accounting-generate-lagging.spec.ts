import { test, expect } from '@playwright/test'
import { mockAccountingClient, clientProfileUrl } from './fixtures/accountingClient'

const PFA = '11111111-1111-1111-1111-111111111111'

/** D100 rămas în urmă (D301 e deja la semnat): cardul lui îl generează direct. */
test('un D100 în draft se generează din cardul lui', async ({ page }) => {
  await page.route('http://localhost:5000/**', route => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', route => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-11' })

  let generated = false
  const row = (type: string, status: string, amount: number, version: string | null) => ({
    declarationId: version, pfaId: PFA, period: '2026-11', type, status, amount, currentVersionId: version, currentVersionNo: version ? 1 : null,
    currentVersionKind: version ? 'INITIAL' : null, blockingReasons: [],
  })
  await page.route(`**/accounting/pfas/${PFA}/declarations?*`, route => route.fulfill({
    json: [
      generated ? row('D100', 'GENERATED', 7, 'd100') : row('D100', 'DRAFT', 7, null),
      row('D301', 'READY_TO_SIGN', 77.1, 'd301'),
      row('D390', 'READY_TO_SIGN', 0, 'd390'),
    ],
  }))
  const calls: string[] = []
  await page.route(`**/accounting/pfas/${PFA}/periods/2026-11/generate`, route => {
    calls.push(route.request().method())
    generated = true
    return route.fulfill({ json: { jobId: 'job-1' } })
  })
  await page.route('**/accounting/jobs/job-1', route => route.fulfill({
    json: { id: 'job-1', type: 'GENERATE_DECLARATIONS', status: 'COMPLETED', progress: { done: 1, total: 1 }, results: [], errors: [] },
  }))

  await page.route(`**/accounting/pfas/${PFA}/periods/2026-11/reconciliation`, route => route.fulfill({
    json: { pfaId: PFA, period: '2026-11', status: 'CLOSED', canClose: false, controls: [], payouts: [] },
  }))
  await page.goto(`${clientProfileUrl(PFA, 'luna')}&luna=2026-11&declaratie=D100`)
  const button = page.getByRole('button', { name: 'Generează', exact: true })
  await expect(page.getByText('Previzualizare, încă negenerată')).toBeVisible({ timeout: 60_000 })
  await button.click()

  await expect.poll(() => calls).toEqual(['POST'])
  await expect(page.getByText('Previzualizare, încă negenerată')).toHaveCount(0)
})
