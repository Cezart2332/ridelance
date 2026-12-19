import { expect, test } from '@playwright/test'

/** Admin → Reduceri: ștergerea definitivă a unui cod, cu confirmare. */

const API = 'http://localhost:5000'

const code = (id: string, text: string) => ({
  id, code: text, amountOffBani: null, percentOff: 20, currency: null, maxRedemptions: 10, timesRedeemed: 4,
  active: true, appliesToAllPayments: true, expiresAtUtc: null, createdAtUtc: '2026-12-01T10:00:00Z',
})

test('un cod se șterge definitiv, doar după confirmare', async ({ page }, info) => {
  const deleted: string[] = []
  let refuse = true
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
  await page.route(`${API}/users/refresh-token`, (route) => route.fulfill({ json: { accessToken: 't', userId: 'admin', role: 'Admin' } }))
  await page.route(`${API}/users/profile`, (route) => route.fulfill({ json: { firstName: 'Admin', lastName: 'RL', email: 'a@example.test', role: 'Admin' } }))
  await page.route(`${API}/admin/discounts`, (route) => route.fulfill({ json: [code('promo_1', 'RIDE20'), code('promo_2', 'PFAOLX')] }))
  await page.route(`${API}/admin/discounts/*`, (route) => {
    if (refuse) return route.fulfill({ status: 500, json: { detail: 'Stripe nu răspunde.' } })
    deleted.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`)
    return route.fulfill({ status: 204 })
  })

  await page.goto('/admin?tab=reduceri')
  const row = page.getByRole('row').filter({ hasText: 'RIDE20' })
  const dialog = page.getByRole('dialog')
  await row.getByRole('button', { name: 'Șterge RIDE20' }).click()
  await expect(dialog.getByText('Clienții care au deja reducerea o păstrează.', { exact: false })).toBeVisible()
  await page.screenshot({ path: `test-results/admin-discount-delete-${info.project.name}.png` })
  await dialog.getByRole('button', { name: 'Renunță' }).click()
  await expect(row).toBeVisible()

  // O eroare lasă codul în listă și spune de ce.
  await row.getByRole('button', { name: 'Șterge RIDE20' }).click()
  await dialog.getByRole('button', { name: 'Șterge definitiv' }).click()
  await expect(page.getByText('Stripe nu răspunde.')).toBeVisible()
  await expect(row).toBeVisible()

  refuse = false
  await row.getByRole('button', { name: 'Șterge RIDE20' }).click()
  await dialog.getByRole('button', { name: 'Șterge definitiv' }).click()
  await expect(row).toHaveCount(0)
  await expect(page.getByRole('row').filter({ hasText: 'PFAOLX' })).toBeVisible()
  expect(deleted).toEqual(['DELETE /admin/discounts/promo_1'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
