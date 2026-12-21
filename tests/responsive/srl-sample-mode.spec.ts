import { test, expect, type Page, type Request } from '@playwright/test'

import { mockSession } from './fixtures/srlSession'

const ROOT = '/app/dashboard-srl'

/**
 * Modulele fără server (sold, facturi, SPV, plăți online) se văd doar cu datele exemplu. Două reguli
 * de păstrat: pe contul real nu apare nicio cifră inventată, iar cu exemplul pornit nicio scriere
 * despre flotă nu ajunge la server.
 */

async function fleetRequests(page: Page) {
  const calls: string[] = []
  page.on('request', (request: Request) => {
    const { pathname, host } = new URL(request.url())
    if (host === 'localhost:5000' && /^\/(cars|rentals|maintenance|documents|srl)(\/|$)/.test(pathname)) calls.push(`${request.method()} ${pathname}`)
  })
  return calls
}

test.beforeEach(async ({ page }) => {
  await mockSession(page)
})

test('contul real nu arată cifre inventate', async ({ page }) => {
  for (const path of ['financiar/sold', 'financiar/facturi', 'financiar/spv-efactura', 'financiar/plati-online']) {
    await page.goto(`${ROOT}/${path}`)
    await expect(page.getByRole('main').getByText('În curând', { exact: true })).toBeVisible()
    await expect(page.getByRole('main').locator('.p-money')).toHaveCount(0)
  }
  await page.goto(ROOT)
  await expect(page.getByText('Adaugă prima mașină')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Date exemplu. Oprește' })).toHaveCount(0)
})

test('exemplul pornește din pagină, rămâne marcat și se oprește din antet', async ({ page }) => {
  await page.goto(`${ROOT}/financiar/facturi`)
  await page.getByRole('button', { name: 'Vezi cu date exemplu' }).click()
  await expect(page.getByText('TG-0105')).toBeVisible()

  await page.getByRole('button', { name: 'Date exemplu. Oprește' }).click()
  await expect(page.getByRole('main').getByText('În curând', { exact: true })).toBeVisible()
})

test('o încasare din exemplu schimbă scadențele, fără nicio cerere la server', async ({ page }) => {
  const calls = await fleetRequests(page)
  await page.goto(`${ROOT}/financiar/scadente?exemplu=1`)
  await expect(page.getByText(/^Restant/)).toBeVisible()

  await page.getByRole('main').getByRole('button', { name: 'Încasează' }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Înregistrează' }).click()
  await expect(page.getByText('Încasarea a fost înregistrată.')).toBeVisible()
  await expect(page.getByText(/^Restant/)).toHaveCount(0)
  expect(calls).toEqual([])
})

test('factura: ciornă, emitere, trimitere în SPV', async ({ page }) => {
  await page.goto(`${ROOT}/financiar/facturi?exemplu=1`)
  await page.getByRole('button', { name: 'Factură nouă' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('combobox', { name: 'Client' }).click()
  await page.getByRole('option', { name: 'Urban Drive PFA' }).click()
  await form.getByRole('button', { name: 'Salvează ciorna' }).click()

  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Emite factura' }).click()
  await expect(sheet.getByText('Factură TG-0106')).toBeVisible()
  await sheet.getByRole('button', { name: 'Trimite în SPV' }).click()
  await expect(sheet.getByText('În prelucrare')).toBeVisible()
})

test('contractul se deschide din listă, cu plățile lui', async ({ page }) => {
  await page.goto(`${ROOT}/inchirieri?exemplu=1`)
  await page.getByRole('button', { name: 'Nord Mobilitate SRL' }).click()
  const sheet = page.getByRole('dialog', { name: /RL-000124/ })
  await sheet.getByRole('tab', { name: 'Plăți' }).click()
  await expect(sheet.getByText('Plăți înregistrate')).toBeVisible()
})
