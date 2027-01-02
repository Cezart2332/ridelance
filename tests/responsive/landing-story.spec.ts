import { test, expect, type Page } from '@playwright/test'

/**
 * Prima pagină: ce răspunde la scroll și la apăsare. Scenele sunt decor, dar textul, butoanele și
 * calculul trebuie să rămână folosibile — inclusiv cu mișcarea redusă și pe telefon.
 */

const API = 'http://localhost:5000'

async function open(page: Page) {
  await page.route(`${API}/**`, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  await page.route(`${API}/users/refresh-token`, (route) => route.fulfill({ status: 401, body: '' }))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

test('orele zilei schimbă ecranul telefonului', async ({ page }) => {
  await open(page)
  const day = page.locator('.l-day')
  const hours = day.getByRole('group', { name: 'Momentele zilei' })
  await hours.scrollIntoViewIfNeeded()

  await hours.getByRole('button', { name: '18:30' }).click()
  await expect(hours.getByRole('button', { name: '18:30' })).toHaveAttribute('aria-pressed', 'true')
  await expect(day.locator('.l-day__clock')).toHaveText('18:30')
  await expect(day.locator('.l-phone__layer[data-on]')).toHaveCount(1)
  await expect(day.locator('.l-phone__layer[data-screen="masina"]')).toHaveAttribute('data-on', /.*/)
})

test('calculul comisionului urmează cursorul și procentul', async ({ page }) => {
  await open(page)
  const cost = page.locator('.l-cost')
  await expect(cost.locator('.l-cost__figure')).toContainText('12.000')
  await cost.getByRole('button', { name: '20%' }).click()
  await expect(cost.locator('.l-cost__figure')).toContainText('24.000')
  await cost.getByRole('slider').fill('5000')
  await expect(cost.locator('.l-cost__figure')).toContainText('48.000')
})

test('drumul are cei șase pași, iar butoanele duc la ei', async ({ page }) => {
  await open(page)
  const route = page.locator('.l-route')
  await expect(route.locator('.l-stop')).toHaveCount(6)
  await expect(route.getByText('Pasul 1 din 6: Înscrierea')).toBeAttached()
  await route.locator('.l-route__jump').getByRole('button', { name: /Autorizarea/ }).click()
  await expect(route.getByText('Pasul 5 din 6: Autorizarea')).toBeInViewport({ timeout: 10_000 })
})

test('butoanele de deasupra dashboardului schimbă ecranul', async ({ page }) => {
  await open(page)
  const dash = page.locator('.l-dash')
  const tab = dash.getByRole('button', { name: 'Chat cu contabilul' })
  await tab.click()
  await expect(tab).toHaveAttribute('aria-pressed', 'true')
  await expect(dash.locator('.l-dash__window picture[data-on]')).toHaveCount(1)
  await expect(dash.locator('.l-dash__window picture[data-on] img')).toHaveAttribute('src', /contabil/)
})

test('paginile publice încep cu antetul de noapte, fără să iasă din ecran', async ({ page }) => {
  await open(page)
  for (const path of ['/servicii', '/masini', '/orase-ridesharing', '/abonamente-preturi', '/fiscal', '/parteneri/bcr', '/despre-ridelance', '/contact', '/termeni-si-conditii']) {
    await page.goto(path)
    await expect(page.locator('.s-night').getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('.s-header')).toHaveClass(/s-header--dark/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true)
  }
})

test('bara de sus ia tonul secțiunii de sub ea', async ({ page }) => {
  await open(page)
  const header = page.locator('.s-header')
  await expect(header).toHaveClass(/s-header--dark/)
  await page.locator('#abonamente').evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY + 200, behavior: 'instant' }))
  await expect(header).not.toHaveClass(/s-header--dark/)
})

test('nimic nu iese din ecran și nimic nu rămâne ascuns la mișcare redusă', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await expect(page.locator('[data-wait]')).toHaveCount(0)
})
