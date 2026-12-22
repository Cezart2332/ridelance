import { expect, test } from '@playwright/test'
import { mockPfaPages, mockPfaSession } from './fixtures/pfaSession'

/** Încasări și plăți: ce așteaptă un răspuns stă în tabul lui, nu deasupra listei. */
test('asocierile propuse sunt doar la „De rezolvat”', async ({ page }) => {
  await mockPfaSession(page)
  await mockPfaPages(page)
  await page.route('**/pfa/ledger/transactions*', (route) =>
    route.fulfill({
      json: {
        attentionCount: 2,
        incomeAttentionCount: 1,
        proposals: [{ id: 'p1', entry: { counterparty: 'OMV Petrom', description: 'Bon' }, transaction: { amount: -120, date: '2026-12-03' } }],
        rows: [
          { id: 't1', date: '2026-12-04', amount: 900, title: 'Bolt Operations', detail: null, paymentMethod: 'BANK', state: 'PAYOUT_RECONCILED', ledgerEntryId: null },
          { id: 't2', date: '2026-12-03', amount: -80, title: 'MOL România', detail: null, paymentMethod: 'BANK', state: 'DOCUMENT_MISSING', ledgerEntryId: 'le-2' },
          { id: 't3', date: '2026-12-02', amount: 450, title: 'Încasare necunoscută', detail: null, paymentMethod: 'BANK', state: 'NEEDS_REVIEW', ledgerEntryId: null },
        ],
      },
    }),
  )
  await page.goto('/app/dashboard/contabilitate/tranzactii')
  await expect(page.getByText('Bolt Operations')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('Am găsit plata acestui bon în cont')).toHaveCount(0)

  await page.getByRole('button', { name: 'De rezolvat · 3' }).click()
  await expect(page.getByText('Am găsit plata acestui bon în cont')).toBeVisible()
  await expect(page.getByText('Încasare necunoscută')).toBeVisible()
  await expect(page.getByText('Bolt Operations')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})
