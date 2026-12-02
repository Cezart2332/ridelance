import { test, expect } from '@playwright/test'
import { mockAccountingClient, clientProfileUrl } from './fixtures/accountingClient'

const PFA = '11111111-1111-1111-1111-111111111111'

/** Până la depunere, orice pas al declarației are „Regenerează” (aici: Pregătit pentru depunere). */
test('un D301 pregătit pentru depunere se poate regenera', async ({ page }) => {
  await page.route('http://localhost:5000/**', route => route.fulfill({ json: [] }))
  await page.route('**/users/refresh-token', route => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', route => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await mockAccountingClient(page, { pfaId: PFA, userId: 'client', name: 'Ion Popescu PFA', email: 'ion@example.test', period: '2026-11' })

  let status = 'READY_TO_SIGN'
  const row = (type: string, rowStatus: string, amount: number, version: string) => ({
    declarationId: `decl-${version}`, pfaId: PFA, period: '2026-11', type, status: rowStatus, amount, currentVersionId: version, currentVersionNo: 1,
    currentVersionKind: 'INITIAL', blockingReasons: [],
  })
  await page.route(`**/accounting/pfas/${PFA}/declarations?*`, route => route.fulfill({
    json: [row('D100', 'READY_TO_SIGN', 7, 'd100'), row('D301', status, 77.1, 'd301'), row('D390', 'READY_TO_SIGN', 0, 'd390')],
  }))
  await page.route('**/accounting/declarations/decl-d301', route => route.fulfill({
    json: {
      id: 'decl-d301', pfaId: PFA, period: '2026-11', type: 'D301', currentVersionId: 'd301',
      versions: [{
        id: 'd301', declarationId: 'decl-d301', versionNo: 1, kind: 'INITIAL', status, amount: 77.1, schemaVersion: 'v1-20200130',
        rectificationReason: null, hasXml: true, hasPdf: true, receiptNumber: null, receiptFile: null, statusHistory: [],
        createdAt: '2026-12-02T07:00:00Z', rowVersion: '1',
      }],
    },
  }))
  await page.route('**/accounting/declaration-versions/d301/validation', route => route.fulfill({ body: '' }))
  const actions: unknown[] = []
  await page.route('**/accounting/declaration-versions/d301/transitions', route => {
    actions.push(route.request().postDataJSON())
    status = 'GENERATED'
    return route.fulfill({ json: {} })
  })
  await page.route(`**/accounting/pfas/${PFA}/periods/2026-11/reconciliation`, route => route.fulfill({
    json: { pfaId: PFA, period: '2026-11', status: 'CLOSED', canClose: false, controls: [], payouts: [] },
  }))

  await page.goto(`${clientProfileUrl(PFA, 'luna')}&luna=2026-11&declaratie=D301`)
  const regenerate = page.getByRole('button', { name: 'Regenerează', exact: true })
  await expect(regenerate).toBeVisible({ timeout: 60_000 })
  await regenerate.click()

  await expect.poll(() => actions).toEqual([{ action: 'REGENERATE' }])
  await expect(page.getByRole('button', { name: 'Validează', exact: true })).toBeVisible()
})
