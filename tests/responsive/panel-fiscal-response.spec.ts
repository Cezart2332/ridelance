import { expect, test } from '@playwright/test'
import { mockAccountingClient } from './fixtures/accountingClient'

/**
 * Rezumatul fiscal al anului stă în tabelul „Clienți PFA”. Un server vechi îl trimite fără rânduri;
 * lista rămâne utilizabilă: spune ce lipsește și deschide dosarul clientului ca de obicei.
 */
test('lista clienților rămâne utilizabilă când serverul vechi trimite un rezumat fiscal fără rânduri', async ({ page }) => {
  test.setTimeout(60_000)
  await page.route('**/users/refresh-token', (route) => route.fulfill({ json: { accessToken: 'test', userId: 'staff', role: 'Contabil' } }))
  await page.route('**/users/profile', (route) => route.fulfill({ json: { firstName: 'Ana', lastName: 'Contabil', role: 'Contabil' } }))
  await page.route('**/notifications', (route) => route.fulfill({ json: [] }))
  await mockAccountingClient(page, { pfaId: 'client', userId: 'owner', name: 'ION POPESCU PFA', email: 'ion@example.test' })
  await page.route('**/accounting/fiscal-overview**', (route) => route.fulfill({ json: [] }))

  await page.goto('/contabil?tab=clienti')
  await expect(page.getByText(/Rezumatul fiscal nu este disponibil\./)).toBeVisible({ timeout: 45_000 })
  const open = page.getByRole('link', { name: 'Deschide dosarul ION POPESCU PFA' })
  await expect(open).toBeVisible()
  await open.click()
  await expect(page.getByRole('heading', { name: 'ION POPESCU PFA' })).toBeVisible({ timeout: 30_000 })
})
