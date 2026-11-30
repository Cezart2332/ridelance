import { expect, test, type Page } from '@playwright/test'

/** Acordul pentru cookies: ce se salvează, ce nu pornește fără el și cum se schimbă. */

const API = 'http://localhost:5000'
const KEY = 'ridelance.cookies'

// Vizitator nou, fără alegerea pusă dinainte în `playwright.config.ts`.
test.use({ storageState: { cookies: [], origins: [] } })

const banner = (page: Page) => page.getByTestId('cookie-banner')
const choice = (page: Page) => page.evaluate((key) => (JSON.parse(localStorage.getItem(key) ?? 'null') as { choice: string } | null)?.choice ?? null, KEY)
const keys = (page: Page) => page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)])

test.beforeEach(async ({ page }) => {
  await page.route(`${API}/**`, (route) => route.fulfill({ json: [] }))
})

test('bannerul apare o dată, cu două butoane la fel de mari', async ({ page }, info) => {
  await page.goto('/')
  await expect(banner(page)).toBeVisible({ timeout: 30_000 })
  expect(await choice(page)).toBeNull()

  const essential = await banner(page).getByRole('button', { name: 'Doar esențiale' }).boundingBox()
  const all = await banner(page).getByRole('button', { name: 'Acceptă toate' }).boundingBox()
  expect(Math.abs(essential!.width - all!.width)).toBeLessThan(2)
  expect(Math.abs(essential!.height - all!.height)).toBeLessThan(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `test-results/cookie-banner-${info.project.name}.png` })

  await banner(page).getByRole('button', { name: 'Doar esențiale' }).click()
  await expect(banner(page)).toHaveCount(0)
  expect(await choice(page)).toBe('essential')
  await page.reload()
  await expect(page.getByRole('contentinfo')).toBeAttached({ timeout: 30_000 })
  await expect(banner(page)).toHaveCount(0)
})

test('fără acord nu se reține sursa vizitei, iar identificatorul vechi al hărții se șterge', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('mapbox.eventData.uuid:x', 'vechi')
    sessionStorage.setItem('ridelance.source', 'facebook')
    localStorage.setItem('rl_favorite_cars', '["c1"]')
  })
  await page.goto('/?utm_source=google')
  await expect(banner(page)).toBeVisible({ timeout: 30_000 })

  const left = await keys(page)
  expect(left).not.toContain('mapbox.eventData.uuid:x')
  expect(left).not.toContain('ridelance.source')
  // Ce e al omului rămâne.
  expect(left).toContain('rl_favorite_cars')
})

test('alegerea se schimbă din subsol și din politică, iar retragerea șterge ce era opțional', async ({ page }) => {
  await page.goto('/politica-cookies')
  await expect(banner(page)).toBeVisible({ timeout: 30_000 })
  await banner(page).getByRole('button', { name: 'Acceptă toate' }).click()
  expect(await choice(page)).toBe('all')
  await page.evaluate(() => localStorage.setItem('mapbox.eventData:x', '1'))

  await page.getByRole('contentinfo').getByRole('button', { name: 'Setări cookies' }).click()
  await expect(banner(page)).toBeVisible()
  await banner(page).getByRole('button', { name: 'Doar esențiale' }).click()
  expect(await choice(page)).toBe('essential')
  expect(await keys(page)).not.toContain('mapbox.eventData:x')

  await page.getByRole('main').or(page.locator('body')).getByRole('button', { name: 'Setări cookies' }).first().click()
  await expect(banner(page)).toBeVisible()
})

test('politica se deschide din banner și din subsol și spune ce folosim', async ({ page }, info) => {
  await page.goto('/')
  await banner(page).getByRole('link', { name: 'Politica de cookies' }).click()
  await expect(page).toHaveURL(/politica-cookies/)
  await expect(page.getByText('2. Cele esențiale')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/refreshToken \(cookie, 7 zile\)/)).toBeVisible()
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Politica de cookies' }).first()).toHaveAttribute('href', '/politica-cookies')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `test-results/cookie-policy-${info.project.name}.png`, fullPage: true })
})

test('alegerea expiră după șase luni și bannerul întreabă din nou', async ({ page }) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ choice: 'all', version: 1, at: Date.now() - 200 * 24 * 3600 * 1000 }))
  }, KEY)
  await page.goto('/')
  await expect(banner(page)).toBeVisible({ timeout: 30_000 })
})

test('bannerul nu stă peste plată', async ({ page }) => {
  await page.goto('/checkout')
  await page.waitForTimeout(1500)
  await expect(banner(page)).toHaveCount(0)
})
