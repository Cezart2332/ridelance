import { expect, test, type Page } from '@playwright/test'

import { mockPfaSession } from './fixtures/pfaSession'

const ROOT = '/app/dashboard'

/** Taxele PFA-ului pe două grupuri: anualele estimate, lunarele cu sumele reale pe lunile declarate. */
async function open(page: Page, path: string, theme: 'light' | 'dark' = 'light') {
  await page.addInitScript((value) => localStorage.setItem('rl-dashboard-theme', value), theme)
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+02:00'))
  await mockPfaSession(page)
  await page.goto(`${ROOT}${path}`)
  const card = page.getByTestId('estimated-taxes-card')
  await expect(card.getByTestId('monthly-taxes')).toBeVisible()
  return card
}

const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)

test('Acasă: anualele și lunarele sunt separate, cu totalul lor', async ({ page }) => {
  const card = await open(page, '')

  const annual = card.getByTestId('annual-taxes')
  await expect(annual.locator('tbody tr')).toHaveText([/CASS/, /CAS/, /Impozit pe venit/, /Total anuale/])
  await expect(annual).not.toContainText('TVA')
  await expect(annual.locator('[data-row="annualTotal"]')).toContainText('19.320,00 lei')

  const total = card.getByTestId('monthly-taxes').locator('[data-row="monthlyTotal"]')
  await expect(total).toContainText('Cumulat 2026')
  await expect(total).toContainText('1.604,89 lei')
  await expect(total).toContainText('343,52 lei')
  await expect(total).toContainText('estimat 289,89 lei')
  await noOverflow(page)
})

test('o lună declarată arată suma din declarație, luna curentă și lunile fără nimic rămân estimate', async ({ page }) => {
  const card = await open(page, '')
  const cell = (month: number, tax: string) => card.locator(`[data-month="${month}"] [data-tax="${tax}"]`)

  // Ultimele trei luni, cea curentă sus. Money scrie suma și pentru cititoare de ecran, deci între sumă și sursă mai e text.
  await expect(card.locator('[data-month]')).toHaveCount(3)
  await expect(cell(12, 'vat')).toHaveText(/^41,58 lei.*Estimat$/)
  await expect(cell(11, 'vat')).toHaveText(/^187,00 lei.*Depusă$/)
  await expect(cell(11, 'nonResidentTax')).toHaveText(/^39,00 lei.*Declarație în pregătire$/)
  await expect(cell(10, 'vat')).toHaveText(/^291,00 lei.*Din rapoarte$/)

  await card.getByRole('button', { name: 'Toate lunile' }).click()
  await expect(card.locator('[data-month]')).toHaveCount(7)
  await expect(cell(7, 'vat')).toHaveText(/^248,31 lei.*Estimat$/)
  await expect(cell(8, 'nonResidentTax')).toHaveText(/^66,00 lei.*La contabil$/)
  await expect(cell(6, 'vat')).toHaveText(/^251,00 lei.*Confirmată ANAF$/)
})

for (const theme of ['light', 'dark'] as const) {
  test(`pagina de taxe: toate lunile și aceleași cifre, 390px și desktop, ${theme}`, async ({ page }, info) => {
    if (info.project.name === 'mobile') await page.setViewportSize({ width: 390, height: 844 })
    const card = await open(page, '/contabilitate/taxe-declaratii', theme)

    await expect(card.locator('[data-month]')).toHaveCount(7)
    await expect(card.locator('[data-row="monthlyTotal"]')).toContainText('1.604,89 lei')
    await expect(card.locator('[data-row="monthlyFullYear"]')).toContainText('2.160,00 lei')
    await expect(card.locator('[data-row="annualTotal"]')).toContainText('19.320,00 lei')
    await noOverflow(page)
    // Tabelele încap: fără derulare laterală în card.
    for (const id of ['annual-taxes', 'monthly-taxes']) {
      const inner = await card.getByTestId(id).evaluate((el) => {
        const wrap = el.classList.contains('p-table-wrap') ? el : el.querySelector('.p-table-wrap')!
        return wrap.scrollWidth - wrap.clientWidth
      })
      expect(inner).toBeLessThanOrEqual(1)
    }
    await card.screenshot({ path: `test-results/pfa-taxes-split-${info.project.name}-${theme}.png` })
  })
}

test('situația financiară: taxele anuale și lunare au cifre separate', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00+02:00'))
  await mockPfaSession(page)
  await page.goto(`${ROOT}/contabilitate/situatie-financiara`)

  await expect(page.locator('.p-stat', { hasText: 'Taxe anuale' })).toContainText('2.084,40')
  const monthly = page.locator('.p-stat', { hasText: 'Taxe lunare' })
  await expect(monthly).toContainText('226,00')
  await expect(monthly).toContainText('Din declarații și rapoarte')
  await noOverflow(page)
})
